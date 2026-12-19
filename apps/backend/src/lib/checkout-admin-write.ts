import type {
  MedusaRequest,
  MedusaResponse,
  MedusaNextFunction,
} from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  checkoutCoordinationReleaseAccepted,
  checkoutConflict,
} from "./checkout-coordination";
import { checkoutCollectionCart } from "./checkout-write-middleware";
import { guardedCartHttpWrite } from "./checkout-http-write";

export type SecondaryOrderResource = "claim" | "return" | "exchange" | "change";
export type AdminCheckoutTarget =
  | { kind: "order" | "collection" | "payment" | "fulfillment"; id: string }
  | { kind: "secondary"; resource: SecondaryOrderResource; id: string };
export function adminCheckoutWriteTarget(
  rawUrl: string,
): AdminCheckoutTarget | null {
  const raw = rawUrl.split("?")[0],
    path = decodeURIComponent(raw);
  if (
    raw !== path ||
    /[\\\x00-\x20\x7f%]/.test(path) ||
    path.includes("//") ||
    path.split("/").some((p) => p === "." || p === "..")
  )
    throw Error("Ambiguous admin write path");
  const match = path.match(
    /^\/admin\/(orders|draft-orders|order-edits|claims|returns|exchanges|order-changes|payment-collections|payments|fulfillments)\/([^/]+)(?:\/|$)/,
  );
  if (!match) return null;
  if (match[1] === "orders" && match[2] === "export") return null;
  // Static native provider-list path is not a payment identity.
  if (match[1] === "payments" && match[2] === "payment-providers") return null;
  if (match[1] === "fulfillments") {
    if (!/^ful_[A-Za-z0-9]+$/.test(match[2]))
      throw Error("Invalid fulfillment identity");
    return { kind: "fulfillment", id: match[2] };
  }
  const secondary: Record<
    string,
    { resource: SecondaryOrderResource; pattern: RegExp }
  > = {
    claims: { resource: "claim", pattern: /^claim_[A-Za-z0-9]+$/ },
    returns: { resource: "return", pattern: /^return_[A-Za-z0-9]+$/ },
    exchanges: { resource: "exchange", pattern: /^oexc_[A-Za-z0-9]+$/ },
    "order-changes": { resource: "change", pattern: /^ordch_[A-Za-z0-9]+$/ },
  };
  const resource = secondary[match[1]];
  if (resource) {
    if (!resource.pattern.test(match[2]))
      throw Error("Invalid secondary order identity");
    return { kind: "secondary", resource: resource.resource, id: match[2] };
  }
  const kind = ["orders", "draft-orders", "order-edits"].includes(match[1])
    ? "order"
    : match[1] === "payments"
      ? "payment"
      : "collection";
  const pattern =
    kind === "order"
      ? /^order_[A-Za-z0-9]+$/
      : kind === "payment"
        ? /^pay_[A-Za-z0-9]+$/
        : /^pay_col_[A-Za-z0-9]+$/;
  if (!pattern.test(match[2]))
    throw Error("Unsupported native payment/order write identity");
  return { kind, id: match[2] };
}
async function orderCart(scope: MedusaContainer, id: string) {
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order_cart",
    fields: ["cart_id"],
    filters: { order_id: id },
  });
  if (data.length !== 1 || !data[0].cart_id) checkoutConflict();
  return data[0].cart_id;
}
/** Refuse native/manual-money bypasses; never implements capture/refund/recovery. */
export async function checkoutAdminWriteMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  if (
    !checkoutCoordinationReleaseAccepted &&
    process.env.IYZICO_NATIVE_TEST_CHECKOUT_ENABLED !== "true" &&
    process.env.MERCHANT_TEST_CHECKOUT_ENABLED !== "true"
  ) {
    // Disabling staging flags must not reopen native money-moving endpoints over refund history.
    try {
      if (
        /^\/admin\/(orders|draft-orders|order-edits|claims|returns|exchanges|order-changes|payments|payment-collections|fulfillments)(?:\/|$|\?)/.test(
          req.originalUrl,
        )
      ) {
        const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
        const partialInstalled = await db.raw(
          "select to_regclass('merchant_partial_refund') is not null as installed",
        );
        if (
          partialInstalled.rows[0]?.installed &&
          (await db("merchant_partial_refund").first())
        )
          checkoutConflict();
        const installed = await db.raw(
          "select to_regclass('merchant_order_refund') is not null as installed",
        );
        if (
          installed.rows[0]?.installed &&
          (await db("merchant_order_refund").first())
        )
          checkoutConflict();
      }
      return next();
    } catch (error) {
      return next(error);
    }
  }
  try {
    const target = adminCheckoutWriteTarget(req.originalUrl);
    const relevant =
      target ||
      /^\/admin\/(orders|draft-orders|order-edits|claims|returns|exchanges|order-changes|payments|payment-collections|fulfillments)\/?(?:\?|$)/.test(
        req.originalUrl,
      );
    if (!relevant) return next();
    const body = req.body as Record<string, unknown> | undefined;
    if (
      typeof body?.provider_id === "string" &&
      body.provider_id.startsWith("pp_nowpayments_")
    )
      checkoutConflict();
    // Native authorize route consumes a body session ID independently of its URL order.
    if (body?.payment_session_id !== undefined) {
      if (
        typeof body.payment_session_id !== "string" ||
        !/^payses_[A-Za-z0-9]+$/.test(body.payment_session_id)
      )
        checkoutConflict();
      const session = await req.scope
        .resolve(Modules.PAYMENT)
        .retrievePaymentSession(body.payment_session_id);
      if (session.provider_id.startsWith("pp_nowpayments_")) checkoutConflict();
      // Do not authorize even another provider's session against an uncoordinated cart.
      const sessionCart = await checkoutCollectionCart(
        req.scope,
        session.payment_collection_id,
      );
      if (
        target?.kind !== "order" ||
        (await orderCart(req.scope, target.id)) !== sessionCart
      )
        checkoutConflict();
    }
    const resolvePrimaryCart = async () => {
      if (!target) {
        if (
          typeof body?.order_id !== "string" ||
          !/^order_[A-Za-z0-9]+$/.test(body.order_id)
        )
          checkoutConflict();
        return orderCart(req.scope, body.order_id);
      }
      if (target.kind === "order") return orderCart(req.scope, target.id);
      if (target.kind === "fulfillment")
        return fulfillmentOrderCart(req.scope, target.id);
      if (target.kind === "secondary")
        return secondaryOrderCart(req.scope, target.resource, target.id);
      let collectionId = target.id;
      if (target.kind === "payment") {
        const payment = await req.scope
          .resolve(Modules.PAYMENT)
          .retrievePayment(target.id);
        if (payment.provider_id.startsWith("pp_nowpayments_"))
          checkoutConflict();
        collectionId = payment.payment_collection_id;
      }
      const collection = await req.scope
        .resolve(Modules.PAYMENT)
        .retrievePaymentCollection(collectionId, {
          relations: ["payment_sessions"],
        });
      if (
        collection.payment_sessions?.some((s) =>
          s.provider_id.startsWith("pp_nowpayments_"),
        )
      )
        checkoutConflict();
      return checkoutCollectionCart(req.scope, collectionId);
    };
    const resolveCart = async () => {
      const cart = await resolvePrimaryCart();
      if (
        body?.fulfillment_id !== undefined &&
        (typeof body.fulfillment_id !== "string" ||
          (await fulfillmentOrderCart(req.scope, body.fulfillment_id)) !== cart)
      )
        checkoutConflict();
      // Body identities can target resources independently of the URL. Resolve every
      // supported top-level reference again inside the lane; never trust URL alone.
      for (const [field, resource] of [
        ["claim_id", "claim"],
        ["return_id", "return"],
        ["exchange_id", "exchange"],
        ["order_change_id", "change"],
      ] as const) {
        if (body?.[field] !== undefined) {
          if (
            typeof body[field] !== "string" ||
            (await secondaryOrderCart(
              req.scope,
              resource,
              body[field] as string,
            )) !== cart
          )
            checkoutConflict();
        }
      }
      if (
        body?.order_id !== undefined &&
        (typeof body.order_id !== "string" ||
          !/^order_[A-Za-z0-9]+$/.test(body.order_id) ||
          (await orderCart(req.scope, body.order_id)) !== cart)
      )
        checkoutConflict();
      if (
        body?.payment_collection_id !== undefined &&
        (typeof body.payment_collection_id !== "string" ||
          (await checkoutCollectionCart(
            req.scope,
            body.payment_collection_id,
          )) !== cart)
      )
        checkoutConflict();
      if (body?.payment_session_id !== undefined) {
        if (
          typeof body.payment_session_id !== "string" ||
          !/^payses_[A-Za-z0-9]+$/.test(body.payment_session_id)
        )
          checkoutConflict();
        const session = await req.scope
          .resolve(Modules.PAYMENT)
          .retrievePaymentSession(body.payment_session_id);
        if (
          session.provider_id.startsWith("pp_nowpayments_") ||
          (await checkoutCollectionCart(
            req.scope,
            session.payment_collection_id,
          )) !== cart
        )
          checkoutConflict();
      }
      return cart;
    };
    const assertNoRefund = async (cartId: string) => {
      const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
      const partialInstalled = await db.raw(
        "select to_regclass('merchant_partial_refund') is not null as installed",
      );
      if (
        partialInstalled.rows[0]?.installed &&
        (await db("merchant_partial_refund as r")
          .join("order_cart as c", "c.order_id", "r.order_id")
          .where({ "c.cart_id": cartId })
          .first())
      )
        checkoutConflict();
      const installed = await db.raw(
        "select to_regclass('merchant_order_refund') is not null as installed",
      );
      if (
        installed.rows[0]?.installed &&
        (await db("merchant_order_refund as r")
          .join("order_cart as c", "c.order_id", "r.order_id")
          .where({ "c.cart_id": cartId })
          .first())
      )
        checkoutConflict();
    };
    const cartId = await resolveCart();
    await assertNoRefund(cartId);
    await guardedCartHttpWrite(req, res, next, cartId, async () => {
      if ((await resolveCart()) !== cartId) checkoutConflict();
      await assertNoRefund(cartId);
    });
  } catch (error) {
    if (!res.headersSent && !res.destroyed) next(error);
  }
}

/** Secondary resource identity is resolved from the native module graph, not request order_id. */
export async function secondaryOrderCart(
  scope: MedusaContainer,
  resource: SecondaryOrderResource,
  id: string,
) {
  const definitions = {
    claim: { entity: "order_claim" as const, pattern: /^claim_[A-Za-z0-9]+$/ },
    return: { entity: "return" as const, pattern: /^return_[A-Za-z0-9]+$/ },
    exchange: {
      entity: "order_exchange" as const,
      pattern: /^oexc_[A-Za-z0-9]+$/,
    },
    change: {
      entity: "order_change" as const,
      pattern: /^ordch_[A-Za-z0-9]+$/,
    },
  };
  const definition = definitions[resource];
  if (!definition || !definition.pattern.test(id)) checkoutConflict();
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: definition.entity,
    fields: ["order_id"],
    filters: { id },
  });
  if (
    data.length !== 1 ||
    !data[0].order_id ||
    !/^order_[A-Za-z0-9]+$/.test(data[0].order_id)
  )
    checkoutConflict();
  return orderCart(scope, data[0].order_id);
}

async function fulfillmentOrderCart(scope: MedusaContainer, id: string) {
  if (!/^ful_[A-Za-z0-9]+$/.test(id)) checkoutConflict();
  const rows = await scope
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)("order_fulfillment")
    .where({ fulfillment_id: id })
    .whereNull("deleted_at");
  if (rows.length !== 1) checkoutConflict();
  return orderCart(scope, rows[0].order_id);
}
