import { createHash } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import NowpaymentsProvider from "../../modules/nowpayments/service";
import { ledger } from "../payment-ledger";
import {
  openCredential,
  sealCredential,
  vaultConfiguration,
} from "../payment-connection/vault";
import { checkoutFiatMinorUnits } from "./fiat-amount";
import { lockAdmissionConnectionVersion } from "./connection-version";
import type { AdmissionInstallationOptions } from "./owned-checkout";
const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export function invoiceConfigurationHash(
  options: AdmissionInstallationOptions,
) {
  return digest([
    options.ipnCallbackUrl,
    options.successUrl,
    options.cancelUrl,
    options.payCurrency,
    options.fiatCurrencies,
    "exact-finished-v1",
  ]);
}
function configuration(options: AdmissionInstallationOptions) {
  // Validate public config and secret shape without an env API-key fallback or network.
  NowpaymentsProvider.validateOptions({
    ...options,
    apiKey: "validation-only-not-a-live-key",
  });
  return {
    ipnCallbackUrl: options.ipnCallbackUrl,
    successUrl: options.successUrl,
    cancelUrl: options.cancelUrl,
    payCurrency: options.payCurrency,
    fiatCurrencies: [...options.fiatCurrencies],
    policy: "exact-finished-v1",
  };
}
/** Must be locked with the connection when used to authorize a read/admission. */
export async function pinnedInvoiceOptions(
  trx: Knex.Transaction,
  sessionId: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const vault = vaultConfiguration(env);
  const row = await trx("gateway_invoice_configuration")
    .where({ session_id: sessionId })
    .first();
  if (!row || row.installation_id !== vault.installation)
    throw Error("Invoice configuration unavailable");
  const options = {
    ...row.configuration,
    accountHash: row.account_hash,
    bindingSecret: openCredential(
      row.sealed_binding_secret,
      {
        installation: row.installation_id,
        version: row.credential_version_id,
        field: "invoice_binding_secret",
        invoiceSessionId: sessionId,
      },
      env,
    ),
  } as AdmissionInstallationOptions;
  if (
    row.configuration.policy !== "exact-finished-v1" ||
    invoiceConfigurationHash(options) !== row.configuration_hash
  )
    throw Error("Invoice configuration unavailable");
  configuration(options);
  return { row, options };
}

/**
 * Internal invoice issuance with immutable pre-POST credential/config reservation.
 * Used by the merchant-owned isolated-staging native provider. Existing uncertain attempts
 * are reconciled by the established one-attempt ledger; never a blind second POST.
 */
export async function createVersionedInvoice(
  scope: MedusaContainer,
  options: AdmissionInstallationOptions,
  input: { session_id: string; amount: unknown; currency_code: string },
  env: NodeJS.ProcessEnv = process.env,
  expectedCredentialVersionId?: string,
) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION),
    vault = vaultConfiguration(env);
  const minor = checkoutFiatMinorUnits(input.amount, input.currency_code);
  if (
    !/^payses_[A-Za-z0-9]+$/.test(input.session_id) ||
    !minor ||
    minor === "0"
  )
    throw Error("Invalid invoice obligation");
  const selected = await db.transaction(async (trx) => {
    await trx.raw("set local lock_timeout='5s'");
    let pin = await trx("gateway_invoice_configuration")
      .where({ session_id: input.session_id })
      .first();
    const connection = await lockAdmissionConnectionVersion(
      trx,
      vault.installation,
      undefined,
      pin ? input.session_id : undefined,
    );
    // Merchant option derivation happens outside this transaction. Never combine an
    // old account namespace/binding configuration with a newly activated credential.
    if (
      expectedCredentialVersionId !== undefined &&
      connection.credential_version_id !== expectedCredentialVersionId
    )
      throw Error("Selected invoice credential changed");
    // Re-read after connection serialization; another issuer may have just won this session.
    pin = await trx("gateway_invoice_configuration")
      .where({ session_id: input.session_id })
      .first();
    if (!pin) {
      const publicConfig = configuration(options);
      await trx("gateway_invoice_configuration").insert({
        session_id: input.session_id,
        installation_id: vault.installation,
        credential_version_id: connection.credential_version_id,
        issuance_revision: connection.revision,
        vault_key_id: connection.vault_key_id,
        account_hash: options.accountHash,
        configuration_hash: invoiceConfigurationHash(options),
        configuration: JSON.stringify(publicConfig),
        sealed_binding_secret: JSON.stringify(
          sealCredential(
            options.bindingSecret,
            {
              installation: vault.installation,
              version: connection.credential_version_id,
              field: "invoice_binding_secret",
              invoiceSessionId: input.session_id,
            },
            env,
          ),
        ),
        amount_minor: minor,
        currency: input.currency_code,
      });
    }
    const pinned = await pinnedInvoiceOptions(trx, input.session_id, env);
    if (
      pinned.row.amount_minor !== minor ||
      pinned.row.currency !== input.currency_code ||
      pinned.row.credential_version_id !== connection.credential_version_id
    )
      throw Error("Invoice obligation changed");
    const credential = await trx("gateway_credential_version")
      .where({ id: connection.credential_version_id })
      .first();
    if (!credential) throw Error("Invoice credential unavailable");
    return {
      options: pinned.options,
      apiKey: openCredential(
        credential.sealed_api_key,
        {
          installation: vault.installation,
          version: connection.credential_version_id,
          field: "api_key",
        },
        env,
      ),
    };
  });
  const provider = new NowpaymentsProvider(
    { paymentLedger: ledger(scope), locking: scope.resolve(Modules.LOCKING) },
    { ...selected.options, apiKey: selected.apiKey },
  );
  return provider.initiatePayment({
    amount: input.amount,
    currency_code: input.currency_code,
    data: { session_id: input.session_id },
    context: { idempotency_key: input.session_id },
  } as Parameters<NowpaymentsProvider["initiatePayment"]>[0]);
}
