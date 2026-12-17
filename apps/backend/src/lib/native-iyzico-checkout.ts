import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  completeCartWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  assertCheckoutOwner,
  type CheckoutOwnerProof,
} from "./checkout-persistence/checkout-owner";
import { withCheckoutWriteBarrier } from "./checkout-write-barrier";
import { checkoutHash, checkoutConflict } from "./checkout-coordination";
import { checkoutSnapshot } from "./checkout-snapshot";
import {
  checkoutDisplayedPriceRevision,
  checkoutPricingFingerprint,
  checkoutPricingEvidenceValid,
} from "./checkout-pricing";
import {
  nativeIyzicoProjection,
  type IyzicoNativeCart,
} from "./native-iyzico-projection";
import { nativeIyzicoTestConfiguration } from "./native-iyzico-configuration";
import { ledger } from "./payment-ledger";
import { deliveryCoverage } from "./delivery-coverage";
import IyzicoProvider from "../modules/iyzico/service";
import { orderDisplayAmount, orderDisplayId } from "./order-summary";
type Configuration = Extract<
  ReturnType<typeof nativeIyzicoTestConfiguration>,
  { enabled: true }
>;
export type IyzicoHandoffInput = {
  cart_id: string;
  delivery_revision: string;
  price_revision: string;
  identity_number: string;
  trusted_ip: string;
  billing_same_as_shipping: true;
};
export async function assertNativeIyzicoOwner(
  scope: MedusaContainer,
  cartId: string,
  proof: CheckoutOwnerProof,
) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    await assertCheckoutOwner(trx, cartId, proof);
  });
}
async function readCart(scope: MedusaContainer, id: string) {
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    filters: { id },
    fields: [
      "id",
      "completed_at",
      "customer_id",
      "currency_code",
      "region_id",
      "total",
      "subtotal",
      "tax_total",
      "shipping_total",
      "discount_total",
      "email",
      "metadata",
      "shipping_address.*",
      "billing_address.*",
      "region.countries.*",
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
  });
  if (data.length !== 1) checkoutConflict();
  // Native BigNumber's JSON shape is the same shape consumed by the Store API.
  return JSON.parse(JSON.stringify(data[0])) as (typeof data)[0];
}
function deliveryRevision(cart: Awaited<ReturnType<typeof readCart>>) {
  return checkoutHash({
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
    ].map(
      (key) =>
        (cart.shipping_address as unknown as Record<string, unknown>)?.[key] ||
        "",
    ),
    items: (cart.items || [])
      .map((i) => [i?.id, i?.variant_id, i?.quantity, i?.unit_price])
      .sort(),
    codes: (cart.promotions || []).map((p) => p?.code || p?.id).sort(),
  });
}
export async function nativeIyzicoHandoff(
  scope: MedusaContainer,
  input: IyzicoHandoffInput,
  proof: CheckoutOwnerProof,
  configuration: Configuration,
) {
  await assertNativeIyzicoOwner(scope, input.cart_id, proof);
  return withCheckoutWriteBarrier(
    scope,
    input.cart_id,
    undefined,
    async (dispatch) => {
      await assertNativeIyzicoOwner(scope, input.cart_id, proof);
      const cart = await readCart(scope, input.cart_id);
      if (
        cart.completed_at ||
        !checkoutPricingEvidenceValid(cart) ||
        !cart.region_id ||
        input.billing_same_as_shipping !== true ||
        deliveryRevision(cart) !== input.delivery_revision ||
        cart.metadata?.checkout_delivery_revision !== input.delivery_revision ||
        checkoutDisplayedPriceRevision(cart) !== input.price_revision
      )
        checkoutConflict();
      if (!(await deliveryCoverage(scope, cart.id)).supported)
        checkoutConflict();
      const query = scope.resolve(ContainerRegistrationKeys.QUERY);
      const { data: regions } = await query.graph({
        entity: "region",
        filters: { id: cart.region_id },
        fields: ["id", "payment_providers.id"],
      });
      if (
        !regions[0]?.payment_providers?.some(
          (p) => p?.id === configuration.provider_id,
        )
      )
        checkoutConflict();
      const service = ledger(scope),
        guards = await service.listGatewayCheckouts(
          { cart_id: cart.id },
          { take: 1 },
        ),
        hash = checkoutSnapshot(cart),
        pricing = checkoutPricingFingerprint(cart);
      if (guards.length) {
        const guard = guards[0],
          sessions = cart.payment_collection?.payment_sessions || [];
        if (
          guard.provider_id !== configuration.provider_id ||
          guard.state !== "ready" ||
          guard.snapshot_hash !== hash ||
          guard.pricing_snapshot_hash !== pricing ||
          sessions.length !== 1 ||
          sessions[0]?.id !== guard.session_id ||
          sessions[0]?.data?.stage !== "ready"
        )
          checkoutConflict();
        return {
          status: "ready" as const,
          checkout_url: sessions[0].data.checkout_url,
        };
      }
      if (cart.payment_collection?.payment_sessions?.length) checkoutConflict();
      // Validate all buyer/cart details BEFORE admitting any native/provider write.
      nativeIyzicoProjection(
        cart as unknown as IyzicoNativeCart,
        {
          id: "payses_validation",
          provider_id: configuration.provider_id,
          amount: cart.total,
          currency_code: cart.currency_code,
        },
        {
          identityNumber: input.identity_number,
          trustedIp: input.trusted_ip,
          billingSameAsShipping: true,
        },
        configuration.options.bindingSecret,
      );
      const id = `gco_${checkoutHash(cart.id)}`;
      dispatch();
      await service.createGatewayCheckouts({
        id,
        cart_id: cart.id,
        snapshot_hash: hash,
        pricing_snapshot_hash: pricing,
        provider_id: configuration.provider_id,
        state: "creating",
      });
      try {
        let collectionId = cart.payment_collection?.id;
        if (!collectionId) {
          const { result } = await createPaymentCollectionForCartWorkflow(
            scope,
          ).run({ input: { cart_id: cart.id } });
          collectionId = result.id;
        }
        const { data: collections } = await query.graph({
          entity: "payment_collection",
          filters: { id: collectionId },
          fields: ["id", "amount", "currency_code"],
        });
        if (
          collections.length !== 1 ||
          String(JSON.parse(JSON.stringify(collections[0])).amount) !==
            String(cart.total) ||
          collections[0].currency_code !== cart.currency_code
        )
          checkoutConflict();
        await createPaymentSessionsWorkflow(scope).run({
          input: {
            payment_collection_id: collectionId,
            provider_id: configuration.provider_id,
          },
        });
        const allocated = await readCart(scope, cart.id),
          sessions = allocated.payment_collection?.payment_sessions || [];
        if (
          checkoutSnapshot(allocated) !== hash ||
          checkoutPricingFingerprint(allocated) !== pricing ||
          sessions.length !== 1 ||
          sessions[0]?.provider_id !== configuration.provider_id
        )
          checkoutConflict();
        const session = sessions[0];
        const projection = nativeIyzicoProjection(
          allocated as unknown as IyzicoNativeCart,
          session,
          {
            identityNumber: input.identity_number,
            trustedIp: input.trusted_ip,
            billingSameAsShipping: true,
          },
          configuration.options.bindingSecret,
        );
        await service.updateGatewayCheckouts({ id, session_id: session.id });
        const updated = await scope
          .resolve(Modules.PAYMENT)
          .updatePaymentSession({
            id: session.id,
            amount: session.amount,
            currency_code: session.currency_code,
            data: { ...session.data, ...projection },
          });
        const fresh = await readCart(scope, cart.id);
        if (
          checkoutSnapshot(fresh) !== hash ||
          checkoutPricingFingerprint(fresh) !== pricing ||
          updated.data?.stage !== "ready" ||
          typeof updated.data.checkout_url !== "string"
        )
          checkoutConflict();
        await service.updateGatewayCheckouts({ id, state: "ready" });
        return {
          status: "ready" as const,
          checkout_url: updated.data.checkout_url,
        };
      } catch (error) {
        try {
          await service.updateGatewayCheckouts({ id, state: "needs_review" });
        } catch {}
        throw error;
      }
    },
  );
}
async function receipt(scope: MedusaContainer, cartId: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data: links } = await query.graph({
    entity: "order_cart",
    filters: { cart_id: cartId },
    fields: ["order_id"],
  });
  if (links.length !== 1 || !links[0]?.order_id) return null;
  const order = await scope
    .resolve(Modules.ORDER)
    .retrieveOrder(links[0].order_id, {
      relations: [
        "items",
        "items.tax_lines",
        "items.adjustments",
        "shipping_methods",
        "shipping_methods.tax_lines",
        "shipping_methods.adjustments",
        "credit_lines",
      ],
    });
  const value = JSON.parse(JSON.stringify(order));
  const total = orderDisplayAmount(value.total),
    display = orderDisplayId(value.display_id);
  if (
    total === null ||
    display === null ||
    total <= 0 ||
    value.status === "canceled"
  )
    checkoutConflict();
  return {
    display_id: display,
    total,
    currency_code: value.currency_code as string,
  };
}
/** Optional verifier is a source-internal test seam, never constructed from HTTP data. */
export async function completeNativeIyzico(
  scope: MedusaContainer,
  cartId: string,
  proof: CheckoutOwnerProof,
  configuration: Configuration,
  verifier?: Pick<IyzicoProvider, "getPaymentStatus">,
) {
  await assertNativeIyzicoOwner(scope, cartId, proof);
  return withCheckoutWriteBarrier(
    scope,
    cartId,
    undefined,
    async (dispatch) => {
      await assertNativeIyzicoOwner(scope, cartId, proof);
      const cart = await readCart(scope, cartId),
        guards = await ledger(scope).listGatewayCheckouts(
          { cart_id: cartId },
          { take: 1 },
        );
      const guard = guards[0],
        sessions = cart.payment_collection?.payment_sessions || [];
      if (
        guards.length !== 1 ||
        guard.provider_id !== configuration.provider_id ||
        guard.state !== "ready" ||
        sessions.length !== 1 ||
        sessions[0]?.id !== guard.session_id ||
        sessions[0]?.provider_id !== configuration.provider_id ||
        guard.snapshot_hash !== checkoutSnapshot(cart) ||
        guard.pricing_snapshot_hash !== checkoutPricingFingerprint(cart)
      )
        checkoutConflict();
      if (cart.completed_at) {
        const order = await receipt(scope, cartId);
        if (!order) checkoutConflict();
        return { status: "order" as const, order };
      }
      const provider =
        verifier ||
        new IyzicoProvider(
          { paymentLedger: ledger(scope) },
          configuration.options,
        );
      if (
        (await provider.getPaymentStatus({ data: sessions[0].data })).status !==
        "captured"
      )
        return { status: "pending" as const };
      dispatch();
      const result = await completeCartWorkflow(scope).run({
        input: { id: cartId },
        throwOnError: false,
      });
      if (result.errors.length || !result.transaction.hasFinished())
        checkoutConflict();
      const order = await receipt(scope, cartId);
      if (!order) checkoutConflict();
      return { status: "order" as const, order };
    },
  );
}
