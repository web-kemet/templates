import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  BigNumber,
  MathBN,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils";
import { ledger } from "./payment-ledger";
import { nowpaymentsFiatPrecision } from "./nowpayments-invoices";
import { claimNowpaymentsBinding } from "./nowpayments-bindings";
import type { NowpaymentsClient } from "../integrations/nowpayments/client";

type RevisionInput = {
  id: string;
  state: string;
  request_hash: string;
  invoice_id: string | null;
  updated_at: Date | string;
};
export function invoiceRecoveryRevision(attempt: RevisionInput) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        attempt.id,
        attempt.state,
        attempt.request_hash,
        attempt.invoice_id,
        new Date(attempt.updated_at).toISOString(),
      ]),
    )
    .digest("hex");
}
function reject(message: string): never {
  throw new MedusaError(MedusaError.Types.CONFLICT, message);
}
/** Recovery restores a recorded invoice identity only; never creates an invoice or pays an order. */
export async function recoverNowpaymentsInvoice(
  scope: MedusaContainer,
  client: Pick<NowpaymentsClient, "payment">,
  input: {
    attempt_id: string;
    payment_id: string;
    revision: string;
    account_hash: string;
    actor_id: string;
    confirm: boolean;
  },
) {
  if (!process.env.REDIS_URL) reject("Recovery requires shared Redis locking");
  if (
    input.confirm !== true ||
    !/^gat_[a-f0-9]{64}$/.test(input.attempt_id) ||
    !/^[1-9][0-9]{0,39}$/.test(input.payment_id) ||
    !/^[a-f0-9]{64}$/.test(input.revision) ||
    !/^[a-f0-9]{64}$/.test(input.account_hash) ||
    !/^user_[A-Za-z0-9]+$/.test(input.actor_id)
  )
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Invalid confirmed recovery request",
    );
  return scope.resolve(Modules.LOCKING).execute(
    `nowpayments:attempt:${input.attempt_id.slice(4)}`,
    async (signal?: AbortSignal) => {
      const service = ledger(scope);
      const attempt = await service.retrieveGatewayAttempt(input.attempt_id);
      if (invoiceRecoveryRevision(attempt) !== input.revision)
        reject("Invoice attempt changed; reload before recovery");
      if (
        !["creating", "needs_review"].includes(attempt.state) ||
        attempt.invoice_id ||
        attempt.account_hash !== input.account_hash ||
        attempt.provider !== "nowpayments"
      )
        reject("Invoice attempt is not eligible for recovery");
      // Avoid interfering with active/just-failed creation. Both paths share this lock.
      if (Date.now() - new Date(attempt.updated_at).getTime() < 600000)
        reject(
          "Wait at least ten minutes after the last attempt update before recovery",
        );
      signal?.throwIfAborted();
      const remote = await client.payment(input.payment_id);
      const digits = nowpaymentsFiatPrecision[attempt.currency];
      if (
        !remote.invoice_id ||
        digits === undefined ||
        !/^(0|[1-9][0-9]*)(\.[0-9]{1,3})?$/.test(remote.price_amount)
      )
        reject("Provider payment has no matching invoice price");
      const minor = new BigNumber(
        MathBN.mult(remote.price_amount, 10 ** digits),
      ).numeric;
      if (
        remote.id !== input.payment_id ||
        remote.reference !== attempt.reference ||
        remote.price_currency !== attempt.currency ||
        remote.pay_currency !== attempt.pay_currency ||
        !Number.isSafeInteger(minor) ||
        String(minor) !== attempt.amount_minor
      )
        reject("Provider payment does not match the reserved checkout");
      signal?.throwIfAborted();
      await claimNowpaymentsBinding(
        scope,
        attempt.id,
        input.account_hash,
        remote.id,
      );
      const invoiceKey = createHash("sha256")
        .update(
          JSON.stringify([
            "nowpayments",
            input.account_hash,
            remote.invoice_id,
          ]),
        )
        .digest("hex");
      // Canonical provider URL only; never accept a submitted checkout destination.
      const checkoutUrl = `https://nowpayments.io/payment/?iid=${remote.invoice_id}`;
      signal?.throwIfAborted();
      await service.updateGatewayAttempts({
        id: attempt.id,
        state: "ready",
        invoice_id: remote.invoice_id,
        invoice_key: invoiceKey,
        checkout_url: checkoutUrl,
        recovered_by: input.actor_id,
        recovered_at: new Date(),
      });
      return { recovered: true, order_completed: false };
    },
    { timeout: 5, expire: 60 },
  );
}
