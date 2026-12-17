import { nowpaymentsSettlement } from "../integrations/nowpayments/settlement";
import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { BigNumber, MathBN, Modules } from "@medusajs/framework/utils";
import { ledger } from "./payment-ledger";
import { nowpaymentsFiatPrecision } from "./nowpayments-invoices";
import {
  NowpaymentsApiError,
  NowpaymentsTransportError,
  type NowpaymentsClient,
} from "../integrations/nowpayments/client";

class BindingMismatch extends Error {}
const MAX_ATTEMPTS = 6;
const BATCH_SIZE = 20;
/** No Medusa authorize/capture/complete workflows are called by this processor. */
export async function reconcileNowpaymentsInbox(
  scope: MedusaContainer,
  client: Pick<NowpaymentsClient, "payment">,
  accountHash: string,
  resolvePinned?: (
    session: string,
  ) => Promise<{
    accountHash: string;
    client: Pick<NowpaymentsClient, "payment">;
  }>,
) {
  if (!/^[a-f0-9]{64}$/.test(accountHash))
    throw new Error("Invalid reconciliation account namespace");
  const service = ledger(scope);
  const locking = scope.resolve(Modules.LOCKING);
  const now = new Date();
  const rows = await service.listGatewayNotifications(
    {
      state: "pending",
      $or: [{ next_attempt_at: null }, { next_attempt_at: { $lte: now } }],
    },
    { take: BATCH_SIZE, order: { created_at: "ASC", id: "ASC" } },
  );
  let examined = 0;
  for (const row of rows) {
    // Serial provider reads keep batch request pressure bounded. Lock acquisition
    // failure propagates; the scheduler retries later without changing ownership.
    await locking.execute(
      `nowpayments:reconcile:${row.id}`,
      async (signal?: AbortSignal) => {
        signal?.throwIfAborted();
        const notification = await service.retrieveGatewayNotification(row.id);
        if (
          notification.state !== "pending" ||
          (notification.next_attempt_at &&
            new Date(notification.next_attempt_at) > new Date())
        )
          return;
        const count = notification.attempts + 1;
        if (count > MAX_ATTEMPTS) {
          await service.updateGatewayNotifications({
            id: notification.id,
            state: "needs_review",
            last_code: "retry_limit",
            next_attempt_at: null,
          });
          return;
        }
        // Persist attempt/backoff before I/O. A killed process cannot hot-loop the
        // same event forever; the pending row becomes eligible again after cooldown.
        await service.updateGatewayNotifications({
          id: notification.id,
          attempts: count,
          next_attempt_at: new Date(
            Date.now() + Math.min(300000, 5000 * 2 ** (count - 1)),
          ),
          last_code: "fetching",
        });
        try {
          const binding = await service.retrieveGatewayPaymentBinding(
            notification.binding_id,
          );
          const attempt = await service.retrieveGatewayAttempt(
            notification.attempt_id,
          );
          const pinned = resolvePinned
            ? await resolvePinned(attempt.session_id)
            : { accountHash, client };
          if (
            binding.account_hash !== pinned.accountHash ||
            attempt.account_hash !== pinned.accountHash
          ) {
            // One configured NOWPayments account per independent installation.
            // Old/wrong-account rows need review, not endless oldest-row starvation.
            await service.updateGatewayNotifications({
              id: notification.id,
              state: "needs_review",
              next_attempt_at: null,
              last_code: "account_mismatch",
            });
            return;
          }
          if (
            binding.attempt_id !== attempt.id ||
            notification.attempt_id !== attempt.id ||
            attempt.provider !== "nowpayments" ||
            attempt.state !== "ready" ||
            !attempt.invoice_id
          )
            throw new BindingMismatch();
          const remote = await pinned.client.payment(binding.payment_id);
          signal?.throwIfAborted();
          const digits = nowpaymentsFiatPrecision[attempt.currency];
          if (
            digits === undefined ||
            !/^(0|[1-9][0-9]*)(\.[0-9]{1,3})?$/.test(remote.price_amount)
          )
            throw new BindingMismatch();
          const minor = new BigNumber(
            MathBN.mult(remote.price_amount, 10 ** digits),
          ).numeric;
          if (
            remote.id !== binding.payment_id ||
            remote.invoice_id !== attempt.invoice_id ||
            remote.reference !== attempt.reference ||
            remote.price_currency !== attempt.currency ||
            remote.pay_currency !== attempt.pay_currency ||
            !Number.isSafeInteger(minor) ||
            String(minor) !== attempt.amount_minor
          )
            throw new BindingMismatch();
          // Content-addressed immutable evidence: do not regress a shared payment
          // state using delayed IPN order. Every event fetches current provider state.
          const settlement = nowpaymentsSettlement(
            remote.status,
            remote.pay_amount,
            remote.actually_paid,
          );
          const key = createHash("sha256")
            .update(
              JSON.stringify([
                notification.id,
                binding.id,
                remote.status,
                settlement,
              ]),
            )
            .digest("hex");
          const id = `gobs_${key}`;
          try {
            await service.createGatewayObservations({
              id,
              observation_key: key,
              notification_id: notification.id,
              binding_id: binding.id,
              payment_status: remote.status,
              settlement_policy: settlement.policy,
              settlement_decision: settlement.decision,
              settlement_reason: settlement.reason,
              quoted_amount: settlement.quoted_amount,
              paid_amount: settlement.paid_amount,
              verified_at: new Date(),
            });
          } catch (error) {
            const [existing] = await service.listGatewayObservations(
              { id },
              { take: 1 },
            );
            if (
              !existing ||
              existing.notification_id !== notification.id ||
              existing.binding_id !== binding.id ||
              existing.payment_status !== remote.status
            )
              throw error;
          }
          signal?.throwIfAborted();
          await service.updateGatewayNotifications({
            id: notification.id,
            state: "verified",
            next_attempt_at: null,
            last_code: "binding_verified",
          });
          examined++;
        } catch (error) {
          // No response bodies, tokens, signatures, PII or arbitrary messages persisted.
          signal?.throwIfAborted();
          const retryable =
            error instanceof NowpaymentsTransportError ||
            (error instanceof NowpaymentsApiError &&
              (error.status === 429 || error.status >= 500));
          await service.updateGatewayNotifications({
            id: notification.id,
            state:
              retryable && count < MAX_ATTEMPTS ? "pending" : "needs_review",
            last_code:
              error instanceof BindingMismatch
                ? "binding_mismatch"
                : retryable
                  ? "provider_temporarily_unavailable"
                  : "reconciliation_failed",
            ...(!retryable || count >= MAX_ATTEMPTS
              ? { next_attempt_at: null }
              : {}),
          });
        }
      },
      { timeout: 5, expire: 60 },
    );
  }
  return { examined };
}
