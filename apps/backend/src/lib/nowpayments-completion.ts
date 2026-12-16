import { checkoutFiatAmountsEqual } from "./checkout-persistence/fiat-amount";
import { checkoutCompletionWorkflowId } from "./checkout-persistence/workflow-identity";
import {
  checkoutPricingFingerprint,
  checkoutPricingEvidenceValid,
} from "./checkout-pricing";
import {
  orderSummaryDetails,
  orderDisplayAmount,
  orderDisplayId,
} from "./order-summary";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { completeCartWorkflow } from "@medusajs/medusa/core-flows";
import { ledger } from "./payment-ledger";
import {
  checkoutConflict,
  checkoutHash,
  withCheckoutWriteLock,
} from "./checkout-coordination";
import { withCheckoutWriteBarrier } from "./checkout-write-barrier";
import { checkoutSnapshot } from "./checkout-snapshot";
import { checkoutCartLane } from "./checkout-lane";
import { freshNowpaymentsVerifier } from "./nowpayments-provider-options";

export async function recordedNowpaymentsOrder(
  scope: MedusaContainer,
  cartId: string,
) {
  checkoutCartLane(cartId);
  const rows = await ledger(scope).listGatewayCompletions(
    { cart_id: cartId },
    { take: 1 },
  );
  const completion = rows[0];
  if (!completion) return { status: "pending" as const };
  if (completion.state !== "finished" || !completion.order_id)
    return { status: "review" as const };
  const guards = await ledger(scope).listGatewayCheckouts(
    { cart_id: cartId },
    { take: 1 },
  );
  if (
    guards.length !== 1 ||
    guards[0].session_id !== completion.session_id ||
    guards[0].state !== "ready"
  )
    checkoutConflict();
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data: links } = await query.graph({
    entity: "order_cart",
    fields: ["order_id", "cart_id"],
    filters: { cart_id: cartId },
  });
  if (links.length !== 1 || links[0].order_id !== completion.order_id)
    checkoutConflict();
  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "status",
      "currency_code",
      "total",
      "subtotal",
      "shipping_total",
      "tax_total",
      "discount_total",
      "items.title",
      "items.variant_title",
      "items.quantity",
      "items.unit_price",
      "items.total",
    ],
    filters: { id: completion.order_id },
  });
  const order = orders[0];
  if (
    orders.length !== 1 ||
    !order ||
    !["pending", "completed", "archived", "requires_action"].includes(
      order.status,
    )
  )
    return { status: "review" as const };
  const displayId = orderDisplayId(order.display_id),
    total = orderDisplayAmount(order.total);
  if (
    displayId === null ||
    total === null ||
    !/^[a-z]{3}$/.test(order.currency_code)
  )
    checkoutConflict();
  return {
    status: "order" as const,
    order: {
      display_id: displayId,
      total,
      currency_code: order.currency_code,
      details: orderSummaryDetails(order),
    },
  };
}

export async function completeNowpaymentsCart(
  scope: MedusaContainer,
  cartId: string,
) {
  return withCheckoutWriteLock(scope, cartId, async (signal) =>
    withCheckoutWriteBarrier(scope, cartId, signal, async (dispatch) => {
      const replay = await recordedNowpaymentsOrder(scope, cartId);
      if (replay.status === "order") return replay;
      if (replay.status === "review") checkoutConflict();
      const service = ledger(scope);
      const guards = await service.listGatewayCheckouts(
        { cart_id: cartId },
        { take: 1 },
      );
      const guard = guards[0];
      if (
        !guard ||
        guard.state !== "ready" ||
        !guard.session_id ||
        guard.provider_id !== process.env.NOWPAYMENTS_PROVIDER_ID
      )
        checkoutConflict();
      const query = scope.resolve(ContainerRegistrationKeys.QUERY);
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
          "payment_collection.payment_sessions.*",
        ],
        filters: { id: cartId },
      });
      const cart = data[0];
      if (
        data.length !== 1 ||
        !cart ||
        cart.completed_at ||
        !checkoutPricingEvidenceValid(cart) ||
        checkoutSnapshot(cart) !== guard.snapshot_hash ||
        checkoutPricingFingerprint(cart) !== guard.pricing_snapshot_hash
      )
        checkoutConflict();
      const sessions = cart.payment_collection?.payment_sessions || [];
      const session = sessions[0];
      if (
        sessions.length !== 1 ||
        !session ||
        session.id !== guard.session_id ||
        session.provider_id !== guard.provider_id ||
        !checkoutFiatAmountsEqual(
          session.amount,
          session.currency_code,
          cart.total,
          cart.currency_code,
        ) ||
        session.currency_code !== cart.currency_code
      )
        checkoutConflict();
      const country = cart.shipping_address?.country_code?.toLowerCase();
      if (
        !country ||
        country === "tr" ||
        !(process.env.NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES || "")
          .split(",")
          .map((v) => v.trim().toLowerCase())
          .includes(country)
      )
        checkoutConflict();
      // Calls provider GET via the adapter; never trusts IPN/observations/session status alone.
      const fresh = await freshNowpaymentsVerifier(scope).authorizePayment({
        data: session.data || {},
        context: { idempotency_key: session.id },
      });
      signal?.throwIfAborted();
      if (fresh.status !== "captured")
        return {
          status:
            fresh.status === "requires_more"
              ? ("pending" as const)
              : ("review" as const),
        };
      const { data: priorOrders } = await query.graph({
        entity: "order_cart",
        fields: ["order_id"],
        filters: { cart_id: cartId },
      });
      if (priorOrders.length) checkoutConflict(); // Never adopt an unrecorded native order.
      const id = `gcm_${checkoutHash(cartId)}`;
      const workflowId = checkoutCompletionWorkflowId(cartId);
      await service.createGatewayCompletions({
        id,
        cart_id: cartId,
        session_id: session.id,
        state: "completing",
        workflow_id: workflowId,
      });
      try {
        signal?.throwIfAborted();
        dispatch();
        // The pinned workflow creates order/link/stock effects BEFORE late authorization.
        // Bind its durable transaction identity before dispatch; this is NOT a retry key
        // or permission to adopt partial work. Failure remains blocked for reconciliation.
        const { result, errors, transaction } = await completeCartWorkflow(
          scope,
        ).run({
          input: { id: cartId },
          context: { transactionId: workflowId },
          throwOnError: false,
        });
        signal?.throwIfAborted();
        if (
          errors?.length ||
          transaction.transactionId !== workflowId ||
          !transaction.hasFinished() ||
          !result?.id
        )
          checkoutConflict();
        const { data: links } = await query.graph({
          entity: "order_cart",
          fields: ["cart_id", "order_id"],
          filters: { cart_id: cartId },
        });
        if (links.length !== 1 || links[0].order_id !== result.id)
          checkoutConflict();
        signal?.throwIfAborted();
        await service.updateGatewayCompletions({
          id,
          state: "finished",
          order_id: result.id,
        });
        return await recordedNowpaymentsOrder(scope, cartId);
      } catch (error) {
        try {
          await service.updateGatewayCompletions({ id, state: "needs_review" });
        } catch {}
        throw error;
      }
    }),
  );
}
