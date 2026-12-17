import { assertNowpaymentsStagingGuards } from "./nowpayments-guards";
import { createHash, createHmac, randomUUID } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { merchantCheckoutInstallation } from "./merchant-checkout";
import { vaultConfiguration, openCredential } from "./vault";
import { pinnedInvoiceOptions } from "../checkout-persistence/invoice-configuration";
import { changeInvoiceDrain } from "../checkout-persistence/invoice-drain";
import NowpaymentsProvider from "../../modules/nowpayments/service";
export function merchantNowpaymentsInstalled(
  env: NodeJS.ProcessEnv = process.env,
) {
  return (
    env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED === "true" &&
    env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
  );
}
/** Separate isolated-staging path; production release acceptance remains false. */
export function nowpaymentsMerchantInstallation(
  env: NodeJS.ProcessEnv = process.env,
) {
  if (
    !merchantNowpaymentsInstalled(env) ||
    env.PAYMENT_CHECKOUT_STAGE !== "isolated-staging" ||
    !env.REDIS_URL ||
    !/^sloc_[A-Za-z0-9]+$/.test(
      env.NOWPAYMENTS_CHECKOUT_STOCK_LOCATION_ID || "",
    )
  )
    throw Error("NOWPayments staging installation unavailable");
  if (
    env.NOWPAYMENTS_API_KEY ||
    env.NOWPAYMENTS_IPN_SECRET ||
    env.NOWPAYMENTS_ACCOUNT_HASH
  )
    throw Error(
      "Merchant crypto checkout cannot use deployment account credentials",
    );
  const installation = merchantCheckoutInstallation(env),
    backend = new URL(env.PAYMENT_BACKEND_ORIGIN || "");
  if (
    backend.protocol !== "https:" ||
    backend.origin !== env.PAYMENT_BACKEND_ORIGIN
  )
    throw Error("Trusted backend origin required");
  const asset = env.PAYMENT_CRYPTO_ASSET || "",
    fiat = (env.PAYMENT_CRYPTO_FIAT_CURRENCIES || "").split(","),
    countries = (env.NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES || "").split(",");
  if (
    !/^[a-z0-9_]{1,40}$/.test(asset) ||
    !countries.length ||
    countries.some((c) => !/^[a-z]{2}$/.test(c) || c === "tr")
  )
    throw Error(
      "Explicit asset/network and non-TR approved shipping countries required",
    );
  NowpaymentsProvider.validateOptions({
    apiKey: "validation-only-not-a-live-key",
    accountHash: "0".repeat(64),
    bindingSecret: "validation-independent-binding-secret-32",
    payCurrency: asset,
    fiatCurrencies: fiat,
    ipnCallbackUrl: backend.origin + "/integrations/nowpayments/ipn",
    successUrl: installation.configuration.origin + "/en/payment-return",
    cancelUrl: installation.configuration.origin + "/en/payment-return",
  });
  return {
    ...installation,
    asset,
    fiat,
    ipnCallbackUrl: backend.origin + "/integrations/nowpayments/ipn",
    successUrl: installation.configuration.origin + "/en/payment-return",
    cancelUrl: installation.configuration.origin + "/en/payment-return",
  };
}
const dbFor = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
export async function nowpaymentsMerchantOptions(
  scope: MedusaContainer,
  env: NodeJS.ProcessEnv = process.env,
) {
  const install = nowpaymentsMerchantInstallation(env);
  await assertNowpaymentsStagingGuards(dbFor(scope));
  const row = await dbFor(scope)("gateway_connection as c")
    .join("gateway_credential_version as v", "v.id", "c.credential_version_id")
    .where({
      "c.id": "nowpayments",
      "c.state": "enabled",
      "v.installation_id": install.vault.installation,
    })
    .whereNull("c.deleted_at")
    .whereNull("v.deleted_at")
    .select("v.id", "v.key_id")
    .first();
  if (!row || !install.vault.keys.has(row.key_id))
    throw Error("Selected NOWPayments account unavailable");
  const options = {
    accountHash: createHash("sha256")
      .update(JSON.stringify([install.vault.installation, row.id]))
      .digest("hex"),
    bindingSecret: createHmac("sha256", install.vault.keys.get(row.key_id)!)
      .update("nowpayments-binding-v1:" + row.id)
      .digest("hex"),
    ipnCallbackUrl: install.ipnCallbackUrl,
    successUrl: install.successUrl,
    cancelUrl: install.cancelUrl,
    payCurrency: install.asset,
    fiatCurrencies: install.fiat,
  };
  NowpaymentsProvider.validateOptions({
    ...options,
    apiKey: "validation-only-not-a-live-key",
  });
  return { ...options, credentialVersionId: row.id as string };
}
export async function nowpaymentsPinnedCredentials(
  scope: MedusaContainer,
  session: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const vault = vaultConfiguration(env);
  return dbFor(scope).transaction(async (trx) => {
    const pinned = await pinnedInvoiceOptions(trx, session, env),
      version = await trx("gateway_credential_version")
        .where({
          id: pinned.row.credential_version_id,
          installation_id: vault.installation,
        })
        .whereNull("deleted_at")
        .first();
    if (!version) throw Error("Pinned NOWPayments credential unavailable");
    const context = { installation: vault.installation, version: version.id };
    return {
      ...pinned,
      apiKey: openCredential(
        version.sealed_api_key,
        { ...context, field: "api_key" },
        env,
      ),
      ipnSecret: openCredential(
        version.sealed_ipn_secret,
        { ...context, field: "ipn_secret" },
        env,
      ),
    };
  });
}
export async function readNowpaymentsActivation(scope: MedusaContainer) {
  const install = nowpaymentsMerchantInstallation(),
    row = await dbFor(scope)("gateway_connection as c")
      .leftJoin(
        "gateway_credential_version as v",
        "v.id",
        "c.credential_version_id",
      )
      .where({ "c.id": "nowpayments" })
      .select("c.revision", "c.state", "v.installation_id")
      .first();
  if (
    row?.installation_id &&
    row.installation_id !== install.vault.installation
  )
    throw Error("Installation mismatch");
  return {
    state: row?.state ?? "disabled",
    revision: row?.revision ?? 0,
    mode: "isolated-staging",
    provider_id: "pp_nowpayments_nowpayments",
    production_ready: false,
  };
}
export async function changeNowpaymentsActivation(
  scope: MedusaContainer,
  actor: string,
  revision: number,
  operation: "enable" | "start_drain" | "finish_drain",
  env: NodeJS.ProcessEnv = process.env,
) {
  const install = nowpaymentsMerchantInstallation(env);
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    revision >= 2147483647
  )
    throw Error("Invalid activation command");
  if (operation !== "enable") {
    if (!["start_drain", "finish_drain"].includes(operation))
      throw Error("Invalid activation operation");
    return changeInvoiceDrain(
      scope,
      actor,
      revision,
      operation === "start_drain" ? "start" : "finish",
      install.vault.installation,
    );
  }
  await dbFor(scope).transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    await assertNowpaymentsStagingGuards(trx);
    // Shared order with conventional selection: never two admitted gateway choices.
    await trx("merchant_payment_selection")
      .insert({ installation_id: install.vault.installation })
      .onConflict("installation_id")
      .ignore();
    const selected = await trx("merchant_payment_selection")
      .where({ installation_id: install.vault.installation })
      .forUpdate()
      .first();
    if (selected.state === "enabled")
      throw Error("Disable conventional checkout before enabling crypto");
    const connection = await trx("gateway_connection")
      .where({ id: "nowpayments" })
      .whereNull("deleted_at")
      .forUpdate()
      .first();
    if (
      !connection ||
      connection.revision !== revision ||
      connection.state !== "configured"
    )
      throw Error("Saved connection changed");
    const evidence = await trx("gateway_connection_audit")
      .where({
        revision,
        credential_version_id: connection.credential_version_id,
        operation: "merchant_read_confirmed",
      })
      .where(
        "created_at",
        ">",
        trx.raw("clock_timestamp()-interval '15 minutes'"),
      )
      .first();
    const version = await trx("gateway_credential_version")
      .where({
        id: connection.credential_version_id,
        installation_id: install.vault.installation,
      })
      .first();
    if (!evidence || !version)
      throw Error("Fresh saved-account read verification required");
    await trx("gateway_connection")
      .where({ id: "nowpayments" })
      .update({
        state: "enabled",
        revision: revision + 1,
        updated_at: trx.raw("clock_timestamp()"),
      });
    await trx("gateway_nowpayments_activation").insert({
      id: "npa_" + randomUUID().replace(/-/g, ""),
      installation_id: install.vault.installation,
      actor_id: actor,
      revision: revision + 1,
      credential_version_id: version.id,
    });
  });
  return { state: "enabled", revision: revision + 1 };
}
