import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  nowpaymentsPinnedCredentials,
  nowpaymentsMerchantInstallation,
} from "./nowpayments-activation";
import { NowpaymentsClient } from "../../integrations/nowpayments/client";
import {
  recoverNowpaymentsInvoice,
  invoiceRecoveryRevision,
} from "../nowpayments-recovery";
import { claimNowpaymentsBinding } from "../nowpayments-bindings";
import { checkoutFiatMinorUnits } from "../checkout-persistence/fiat-amount";
import { ledger } from "../payment-ledger";
/** Explicit owner recovery: provider GET is authoritative; never creates/replaces an invoice. */
export async function recoverMerchantNowpayments(
  scope: MedusaContainer,
  actor: string,
  input: { attempt_id: string; payment_id: string; revision: string },
) {
  nowpaymentsMerchantInstallation();
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !/^gat_[a-f0-9]{64}$/.test(input.attempt_id) ||
    !/^[1-9][0-9]{0,39}$/.test(input.payment_id) ||
    !/^[a-f0-9]{64}$/.test(input.revision)
  )
    throw Error("Invalid confirmed recovery");
  const attempt = await ledger(scope).retrieveGatewayAttempt(input.attempt_id);
  if (invoiceRecoveryRevision(attempt) !== input.revision)
    throw Error("Attempt changed");
  const pin = await nowpaymentsPinnedCredentials(scope, attempt.session_id),
    client = new NowpaymentsClient({ ...pin.options, apiKey: pin.apiKey });
  if (attempt.state !== "ready")
    return recoverNowpaymentsInvoice(scope, client, {
      ...input,
      actor_id: actor,
      account_hash: pin.options.accountHash,
      confirm: true,
    });
  const remote = await client.payment(input.payment_id);
  if (
    remote.id !== input.payment_id ||
    remote.invoice_id !== attempt.invoice_id ||
    remote.reference !== attempt.reference ||
    remote.price_currency !== attempt.currency ||
    remote.pay_currency !== attempt.pay_currency ||
    checkoutFiatMinorUnits(remote.price_amount, remote.price_currency) !==
      attempt.amount_minor ||
    attempt.account_hash !== pin.options.accountHash
  )
    throw Error("Provider recovery identity mismatch");
  await scope
    .resolve<Knex>(
      ContainerRegistrationKeys.PG_CONNECTION,
    )("gateway_nowpayments_recovery")
    .insert({
      actor_id: actor,
      attempt_id: attempt.id,
      payment_id: remote.id,
      revision: input.revision,
    });
  await claimNowpaymentsBinding(
    scope,
    attempt.id,
    attempt.account_hash,
    remote.id,
  );
  return { recovered: true, order_completed: false };
}
