import { withCheckoutWriteBarrier } from "./checkout-write-barrier";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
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
        const provider = process.env.NOWPAYMENTS_PROVIDER_ID || "";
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
              "currency_code",
              "region_id",
              "metadata",
              "shipping_address.*",
              "items.*",
              "shipping_methods.*",
              "promotions.*",
              "payment_collection.id",
              "payment_collection.payment_sessions.*",
            ],
            filters: { id: input.cart_id },
          });
          if (data.length !== 1) checkoutConflict();
          return data[0];
        };
        const cart = await read();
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
          Number(cart.total) !== input.amount ||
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
        const snapshot = (c: typeof cart) =>
          checkoutHash({
            total: String(c.total),
            currency: c.currency_code,
            region: c.region_id,
            email: c.email,
            address: [
              "first_name",
              "last_name",
              "address_1",
              "address_2",
              "city",
              "postal_code",
              "country_code",
              "phone",
            ].map(
              (k) =>
                (c.shipping_address as unknown as Record<string, unknown>)?.[
                  k
                ] || "",
            ),
            items: (c.items || [])
              .map((i) => [
                i?.id,
                i?.variant_id,
                i?.quantity,
                String(i?.unit_price),
                String(i?.total),
              ])
              .sort(),
            shipping: (c.shipping_methods || [])
              .map((s) => [s?.shipping_option_id, String(s?.amount)])
              .sort(),
            promotions: (c.promotions || []).map((p) => p?.id).sort(),
            revision: c.metadata?.checkout_delivery_revision,
          });
        const hash = snapshot(cart);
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
            guard.provider_id !== provider ||
            sessions.length !== 1 ||
            sessions[0]?.id !== guard.session_id
          )
            checkoutConflict();
          const session = sessions[0]!;
          if (
            session.provider_id !== provider ||
            !["pending", "requires_more"].includes(session.status) ||
            Number(session.amount) !== input.amount ||
            session.currency_code !== input.currency
          )
            checkoutConflict();
          return { checkout_url: session.data?.checkout_url };
        }
        // A pre-existing session is never adopted/replaced implicitly.
        if (sessions.length) checkoutConflict();
        signal?.throwIfAborted();
        // Unique durable cart key blocks second creation even after lock loss/crash.
        await service.createGatewayCheckouts({
          id,
          cart_id: cart.id,
          snapshot_hash: hash,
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
            snapshot(fresh) !== hash ||
            created.length !== 1 ||
            created[0]?.provider_id !== provider ||
            Number(created[0].amount) !== input.amount ||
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
