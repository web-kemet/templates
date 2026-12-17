import { merchantNowpaymentsInstalled } from "./payment-connection/nowpayments-activation";
import { checkoutFiatAmountsEqual } from "./checkout-persistence/fiat-amount";
import {
  checkoutDisplayedPriceRevision,
  checkoutPricingChanged,
  checkoutPricingFingerprint,
  checkoutPricingEvidenceValid,
} from "./checkout-pricing";
import { checkoutSnapshot } from "./checkout-snapshot";
import { withCheckoutWriteBarrier } from "./checkout-write-barrier";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  refreshCartItemsWorkflow,
  refreshCartShippingMethodsWorkflow,
  updateTaxLinesWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  checkoutConflict,
  checkoutHash,
  withCheckoutWriteLock,
} from "./checkout-coordination";
import { ledger } from "./payment-ledger";
import { deliveryCoverage } from "./delivery-coverage";

type Handoff = {
  cart_id: string;
  amount: number;
  currency: string;
  delivery_revision: string;
  price_revision: string;
};
export async function coordinatedNowpaymentsHandoff(
  scope: MedusaContainer,
  input: Handoff,
) {
  return withCheckoutWriteLock(scope, input.cart_id, async (signal) =>
    withCheckoutWriteBarrier(
      scope,
      input.cart_id,
      signal,
      async (markDispatched) => {
        const query = scope.resolve(ContainerRegistrationKeys.QUERY);
        const provider = merchantNowpaymentsInstalled()
          ? "pp_nowpayments_nowpayments"
          : process.env.NOWPAYMENTS_PROVIDER_ID || "";
        if (!/^pp_nowpayments_[A-Za-z0-9_-]+$/.test(provider))
          checkoutConflict();
        const read = async () => {
          const { data } = await query.graph({
            entity: "cart",
            fields: [
              "id",
              "completed_at",
              "email",
              "total",
              "subtotal",
              "tax_total",
              "shipping_total",
              "discount_total",
              "currency_code",
              "region_id",
              "metadata",
              "shipping_address.*",
              "items.*",
              "items.tax_lines.*",
              "items.adjustments.*",
              "shipping_methods.*",
              "shipping_methods.tax_lines.*",
              "shipping_methods.adjustments.*",
              "promotions.*",
              "payment_collection.id",
              "payment_collection.payment_sessions.*",
            ],
            filters: { id: input.cart_id },
          });
          if (data.length !== 1) checkoutConflict();
          // Native Medusa amounts are BigNumber objects; normalize its public DTO
          // before comparing exact/display evidence, as in the iyzico owned path.
          return JSON.parse(JSON.stringify(data[0])) as (typeof data)[0];
        };
        let cart = await read();
        if (!checkoutPricingEvidenceValid(cart)) checkoutConflict();
        const country = cart.shipping_address?.country_code?.toLowerCase();
        const approved = (
          process.env.NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES || ""
        )
          .split(",")
          .map((c) => c.trim().toLowerCase())
          .filter(Boolean);
        if (
          !country ||
          country === "tr" ||
          !approved.includes(country) ||
          cart.completed_at ||
          !cart.items?.length ||
          !cart.email ||
          !cart.shipping_address?.address_1 ||
          cart.shipping_methods?.length !== 1 ||
          !checkoutFiatAmountsEqual(
            cart.total,
            cart.currency_code,
            input.amount,
            input.currency,
          ) ||
          cart.currency_code !== input.currency ||
          !cart.metadata?.checkout_delivery_revision
        )
          checkoutConflict();
        const a = cart.shipping_address;
        const deliveryRevision = checkoutHash({
          email: cart.email || "",
          address: [
            "first_name",
            "last_name",
            "address_1",
            "address_2",
            "city",
            "postal_code",
            "country_code",
            "phone",
          ].map((k) => (a as unknown as Record<string, unknown>)?.[k] || ""),
          items: (cart.items || [])
            .map((i) => [i?.id, i?.variant_id, i?.quantity, i?.unit_price])
            .sort(),
          codes: (cart.promotions || []).map((p) => p?.code || p?.id).sort(),
        });
        if (
          input.price_revision !== checkoutDisplayedPriceRevision(cart) ||
          input.delivery_revision !== deliveryRevision ||
          cart.metadata?.checkout_delivery_revision !== deliveryRevision
        )
          checkoutConflict();
        if (!cart.region_id) checkoutConflict();
        if (!(await deliveryCoverage(scope, cart.id)).supported)
          checkoutConflict();
        const { data: regions } = await query.graph({
          entity: "region",
          fields: ["id", "payment_providers.id"],
          filters: { id: cart.region_id },
        });
        if (!regions[0]?.payment_providers?.some((p) => p?.id === provider))
          checkoutConflict();
        // Snapshot excludes collection/session writes and ORM timestamps; includes all
        // financial/address/delivery state. No raw customer data is stored in the guard.
        const hash = checkoutSnapshot(cart);
        const service = ledger(scope);
        const id = `gco_${checkoutHash(input.cart_id)}`;
        const existing = await service.listGatewayCheckouts(
          { cart_id: cart.id },
          { take: 1 },
        );
        const sessions = cart.payment_collection?.payment_sessions || [];
        if (existing.length) {
          const guard = existing[0];
          if (
            guard.state !== "ready" ||
            guard.snapshot_hash !== hash ||
            guard.pricing_snapshot_hash !== checkoutPricingFingerprint(cart) ||
            guard.provider_id !== provider ||
            sessions.length !== 1 ||
            sessions[0]?.id !== guard.session_id
          )
            checkoutConflict();
          const session = sessions[0]!;
          if (
            session.provider_id !== provider ||
            !["pending", "requires_more"].includes(session.status) ||
            !checkoutFiatAmountsEqual(
              session.amount,
              session.currency_code,
              input.amount,
              input.currency,
            ) ||
            session.currency_code !== input.currency
          )
            checkoutConflict();
          return { checkout_url: session.data?.checkout_url };
        }
        // A pre-existing session is never adopted/replaced implicitly.
        if (sessions.length) checkoutConflict();
        signal?.throwIfAborted();
        // Refresh only BEFORE a payable invoice/guard exists. Native workflows are
        // awaited under persistent admission; failures retain uncertainty, not retry.
        markDispatched();
        const itemRefresh = await refreshCartItemsWorkflow(scope).run({
          input: { cart_id: cart.id, force_refresh: true },
        });
        if (!itemRefresh.transaction.hasFinished()) checkoutConflict();
        signal?.throwIfAborted();
        const shippingRefresh = await refreshCartShippingMethodsWorkflow(
          scope,
        ).run({ input: { cart_id: cart.id } });
        if (!shippingRefresh.transaction.hasFinished()) checkoutConflict();
        signal?.throwIfAborted();
        const taxes = await updateTaxLinesWorkflow(scope).run({
          input: {
            cart_id: cart.id,
            force_tax_calculation: true,
            force_refresh_payment_collection: true,
          },
        });
        if (!taxes.transaction.hasFinished()) checkoutConflict();
        signal?.throwIfAborted();
        const repriced = await read();
        if (!checkoutPricingEvidenceValid(repriced)) checkoutConflict();
        if (repriced.payment_collection?.payment_sessions?.length)
          checkoutConflict();
        if (
          checkoutPricingChanged(cart, repriced) ||
          repriced.shipping_methods?.length !== 1 ||
          !(await deliveryCoverage(scope, cart.id)).supported
        ) {
          // Successful refresh with changed prices is NOT an uncertain workflow:
          // return normally so admission releases, but create no invoice or guard.
          return { status: "checkout_changed" as const };
        }
        cart = repriced;
        // Unique durable cart key blocks second creation even after lock loss/crash.
        await service.createGatewayCheckouts({
          id,
          cart_id: cart.id,
          snapshot_hash: hash,
          pricing_snapshot_hash: checkoutPricingFingerprint(cart),
          provider_id: provider,
          state: "creating",
        });
        try {
          signal?.throwIfAborted();
          markDispatched();
          let collectionId = cart.payment_collection?.id;
          if (!collectionId) {
            const { result } = await createPaymentCollectionForCartWorkflow(
              scope,
            ).run({ input: { cart_id: cart.id } });
            collectionId = result.id;
          }
          signal?.throwIfAborted();
          await createPaymentSessionsWorkflow(scope).run({
            input: {
              payment_collection_id: collectionId,
              provider_id: provider,
            },
          });
          signal?.throwIfAborted();
          const fresh = await read();
          const created = fresh.payment_collection?.payment_sessions || [];
          if (
            checkoutSnapshot(fresh) !== hash ||
            checkoutPricingFingerprint(fresh) !==
              checkoutPricingFingerprint(cart) ||
            created.length !== 1 ||
            created[0]?.provider_id !== provider ||
            !checkoutFiatAmountsEqual(
              created[0].amount,
              created[0].currency_code,
              input.amount,
              input.currency,
            ) ||
            created[0].currency_code !== input.currency
          )
            checkoutConflict();
          const session = created[0]!;
          if (
            !["pending", "requires_more"].includes(session.status) ||
            typeof session.data?.checkout_url !== "string"
          )
            checkoutConflict();
          signal?.throwIfAborted();
          await service.updateGatewayCheckouts({
            id,
            state: "ready",
            session_id: session.id,
          });
          return { checkout_url: session.data.checkout_url };
        } catch (error) {
          try {
            signal?.throwIfAborted();
            await service.updateGatewayCheckouts({ id, state: "needs_review" });
          } catch {}
          throw error;
        }
      },
    ),
  );
}
