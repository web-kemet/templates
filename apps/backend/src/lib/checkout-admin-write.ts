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

export function adminCheckoutWriteTarget(
  rawUrl: string,
): { kind: "order" | "collection" | "payment"; id: string } | null {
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
    /^\/admin\/(orders|draft-orders|order-edits|payment-collections|payments)\/([^/]+)(?:\/|$)/,
  );
  if (!match) return null;
  if (match[1] === "orders" && match[2] === "export") return null;
  // Static native provider-list path is not a payment identity.
  if (match[1] === "payments" && match[2] === "payment-providers") return null;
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
  const { data } = await scope
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({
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
  if (!checkoutCoordinationReleaseAccepted) return next();
  try {
    const target = adminCheckoutWriteTarget(req.originalUrl);
    const relevant =
      target ||
      /^\/admin\/(orders|draft-orders|order-edits|payments|payment-collections)\/?(?:\?|$)/.test(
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
    const resolveCart = async () => {
      if (!target) {
        if (
          typeof body?.order_id !== "string" ||
          !/^order_[A-Za-z0-9]+$/.test(body.order_id)
        )
          checkoutConflict();
        return orderCart(req.scope, body.order_id);
      }
      if (target.kind === "order") return orderCart(req.scope, target.id);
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
    const cartId = await resolveCart();
    await guardedCartHttpWrite(req, res, next, cartId, async () => {
      if ((await resolveCart()) !== cartId) checkoutConflict();
    });
  } catch (error) {
    if (!res.headersSent && !res.destroyed) next(error);
  }
}
