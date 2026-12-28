import { checkoutBridgeSecret } from "../checkout-bridge-configuration";
import { isIP } from "node:net";
import { createHmac, randomUUID } from "node:crypto";
import type {
  MedusaContainer,
  BigNumberInput,
} from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import {
  ContainerRegistrationKeys,
  BigNumber,
} from "@medusajs/framework/utils";
import { vaultConfiguration } from "./vault";
import {
  readMerchantGatewayVersion,
  type ConventionalGateway,
} from "./gateway-drafts";
export function merchantCheckoutInstallation(
  env: NodeJS.ProcessEnv = process.env,
) {
  const flag = env.MERCHANT_TEST_CHECKOUT_ENABLED;
  if (flag && !["true", "false"].includes(flag))
    throw Error("Invalid merchant checkout flag");
  if (flag !== "true") throw Error("Merchant test checkout is not installed");
  if (env.PAYMENT_REFUND_REQUEST_IP && !isIP(env.PAYMENT_REFUND_REQUEST_IP))
    throw Error("Invalid installation refund request IP");
  const vault = vaultConfiguration(env),
    bridgeSecret = checkoutBridgeSecret("PAYMENT_CHECKOUT_BRIDGE_SECRET", env),
    origin = new URL(env.PAYMENT_STOREFRONT_ORIGIN || "");
  if (
    origin.protocol !== "https:" ||
    origin.origin !== env.PAYMENT_STOREFRONT_ORIGIN ||
    [...vault.keys.values()].some((key) =>
      [
        key.toString("base64"),
        key.toString("base64url"),
        key.toString("hex"),
      ].includes(bridgeSecret),
    ) ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash
  )
    throw Error("Trusted payment storefront/bridge setup required");
  return {
    vault,
    configuration: {
      origin: origin.origin,
      ...(env.PAYMENT_REFUND_REQUEST_IP
        ? { refundIp: env.PAYMENT_REFUND_REQUEST_IP }
        : {}),
    },
    bridgeSecret,
  };
}
const dbFor = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
const validGateway = (value: unknown): value is ConventionalGateway =>
  typeof value === "string" && ["stripe", "iyzico", "moyasar"].includes(value);
export function merchantAmountMinor(value: BigNumberInput, currency: string) {
  const digits: Record<string, number> = {
    usd: 2,
    eur: 2,
    gbp: 2,
    try: 2,
    sar: 2,
    aed: 2,
    qar: 2,
    bhd: 3,
    kwd: 3,
  };
  const precision = digits[currency];
  if (!Object.prototype.hasOwnProperty.call(digits, currency))
    throw Error("Unsupported merchant checkout currency");
  const text = new BigNumber(value)
    .toString()
    .replace(/(\.[0-9]*?)0+$/, "$1")
    .replace(/\.$/, "");
  const match = /^(0|[1-9][0-9]{0,10})(?:\.([0-9]+))?$/.exec(text);
  if (!match || (match[2] || "").length > precision)
    throw Error("Exact merchant payment amount required");
  const minor =
    BigInt(match[1]) * 10n ** BigInt(precision) +
    BigInt((match[2] || "").padEnd(precision, "0"));
  if (minor <= 0n) throw Error("Positive merchant payment amount required");
  return minor.toString();
}
export async function readMerchantSelection(
  scope: MedusaContainer,
  env: NodeJS.ProcessEnv = process.env,
) {
  const { vault } = merchantCheckoutInstallation(env),
    row = await dbFor(scope)("merchant_payment_selection")
      .where({ installation_id: vault.installation })
      .first();
  const selectedAudit = row?.credential_version_id
    ? await dbFor(scope)("merchant_gateway_audit")
        .where({
          gateway: row.gateway,
          environment: "test",
          credential_version_id: row.credential_version_id,
          operation: "draft_saved",
        })
        .first("revision")
    : null;
  const draft = row?.gateway
    ? await dbFor(scope)("merchant_gateway_draft")
        .where({ gateway: row.gateway, environment: "test" })
        .first()
    : null;
  return {
    revision: row?.revision ?? 0,
    state: row?.state ?? "disabled",
    gateway: row?.gateway ?? null,
    environment: "test" as const,
    mode: "test" as const,
    scope: "merchant_checkout" as const,
    selected_draft_revision: selectedAudit?.revision ?? null,
    saved_credentials_in_use: !!(
      row?.state === "enabled" &&
      draft?.state === "configured" &&
      draft.credential_version_id === row.credential_version_id
    ),
    rotation_available: !!(
      row?.state === "enabled" &&
      draft?.state === "configured" &&
      draft.credential_version_id !== row.credential_version_id
    ),
  };
}
export async function changeMerchantSelection(
  scope: MedusaContainer,
  actor: string,
  input: {
    operation: "enable" | "rotate" | "disable";
    revision: number;
    gateway?: ConventionalGateway;
    draft_revision?: number;
  },
  env: NodeJS.ProcessEnv = process.env,
) {
  const { vault } = merchantCheckoutInstallation(env);
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !Number.isSafeInteger(input.revision) ||
    input.revision < 0 ||
    input.revision >= 2147483647 ||
    !["enable", "rotate", "disable"].includes(input.operation)
  )
    throw Error("Invalid merchant selection command");
  await dbFor(scope).transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    await trx("merchant_payment_selection")
      .insert({ installation_id: vault.installation })
      .onConflict("installation_id")
      .ignore();
    const selection = await trx("merchant_payment_selection")
      .where({ installation_id: vault.installation })
      .forUpdate()
      .first();
    if (selection.revision !== input.revision)
      throw Error("Merchant checkout selection changed");
    let gateway = selection.gateway,
      version = selection.credential_version_id,
      verification = selection.verification_id;
    if (input.operation === "enable" || input.operation === "rotate") {
      const crypto = await trx("gateway_connection")
        .where({ id: "nowpayments" })
        .forUpdate()
        .first();
      if (crypto?.state === "enabled")
        throw Error(
          "Drain new crypto invoices before enabling a conventional gateway",
        );
      if (
        !validGateway(input.gateway) ||
        !Number.isSafeInteger(input.draft_revision)
      )
        throw Error("Supported test gateway required");
      const draft = await trx("merchant_gateway_draft")
        .where({ gateway: input.gateway, environment: "test" })
        .forUpdate()
        .first();
      if (
        !draft ||
        draft.state !== "configured" ||
        draft.revision !== input.draft_revision
      )
        throw Error("Saved gateway draft changed");
      if (
        input.operation === "rotate" &&
        (selection.state !== "enabled" ||
          selection.gateway !== input.gateway ||
          !selection.credential_version_id ||
          selection.credential_version_id === draft.credential_version_id)
      )
        throw Error(
          "Rotation requires a different saved version of the currently enabled gateway",
        );
      if (
        input.operation === "enable" &&
        selection.state === "enabled" &&
        selection.gateway === input.gateway &&
        selection.credential_version_id !== draft.credential_version_id
      )
        throw Error("Use explicit credential rotation or pause checkout first");
      const check = await trx("merchant_gateway_verification")
        .where({
          installation_id: vault.installation,
          gateway: input.gateway,
          credential_version_id: draft.credential_version_id,
        })
        .where(
          "created_at",
          ">",
          trx.raw("clock_timestamp()-interval '15 minutes'"),
        )
        .orderBy("created_at", "desc")
        .first();
      if (!check || check.result !== "read_confirmed")
        throw Error("Fresh account read verification required");
      gateway = input.gateway;
      version = draft.credential_version_id;
      verification = check.id;
    }
    const revision = selection.revision + 1,
      state = input.operation === "disable" ? "disabled" : "enabled";
    await trx("merchant_payment_selection")
      .where({ installation_id: vault.installation })
      .update({
        revision,
        state,
        gateway,
        credential_version_id: version,
        verification_id: verification,
        updated_at: trx.raw("clock_timestamp()"),
      });
    await trx("merchant_payment_selection_audit").insert({
      installation_id: vault.installation,
      revision,
      actor_id: actor,
      operation: input.operation === "rotate" ? "rotated" : state,
      gateway,
      credential_version_id: version,
    });
  });
  return readMerchantSelection(scope, env);
}
export async function reserveMerchantSession(
  scope: MedusaContainer,
  gateway: ConventionalGateway,
  input: { session_id: string; amount: BigNumberInput; currency_code: string },
  env: NodeJS.ProcessEnv = process.env,
) {
  const { vault, configuration } = merchantCheckoutInstallation(env),
    minor = merchantAmountMinor(input.amount, input.currency_code);
  if (!validGateway(gateway) || !/^payses_[A-Za-z0-9]+$/.test(input.session_id))
    throw Error("Native merchant payment session required");
  await dbFor(scope).transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    const selected = await trx("merchant_payment_selection")
      .where({ installation_id: vault.installation })
      .forUpdate()
      .first();
    if (
      !selected ||
      selected.state !== "enabled" ||
      selected.gateway !== gateway
    )
      throw Error("Merchant gateway is not selected/enabled");
    const version = await trx("merchant_gateway_version")
      .where({
        id: selected.credential_version_id,
        installation_id: vault.installation,
        gateway,
        environment: "test",
      })
      .first();
    if (!version) throw Error("Merchant credential version unavailable");
    // A unique immutable native-session reservation is committed BEFORE provider I/O.
    // Any uncertain creation is blocked, never retried with another account/version.
    await trx("merchant_payment_session").insert({
      session_id: input.session_id,
      installation_id: vault.installation,
      selection_revision: selected.revision,
      gateway,
      environment: "test",
      credential_version_id: version.id,
      vault_key_id: version.key_id,
      amount_minor: minor,
      currency: input.currency_code,
      configuration: JSON.stringify(configuration),
    });
  });
  return merchantSessionConfiguration(scope, gateway, input.session_id, env);
}
export async function merchantVersionOptions(
  scope: MedusaContainer,
  gateway: ConventionalGateway,
  version: string,
  configuration: { origin: string; refundIp?: string },
  env: NodeJS.ProcessEnv = process.env,
) {
  const vault = vaultConfiguration(env),
    row = await dbFor(scope)("merchant_gateway_version")
      .where({
        id: version,
        installation_id: vault.installation,
        gateway,
        environment: "test",
      })
      .first();
  if (!row || !vault.keys.has(row.key_id))
    throw Error("Pinned merchant vault key unavailable");
  const credentials = await readMerchantGatewayVersion(
    scope,
    gateway,
    "test",
    version,
    env,
  );
  const bindingSecret = createHmac("sha256", vault.keys.get(row.key_id)!)
    .update(
      JSON.stringify([
        "merchant-checkout-binding-v1",
        vault.installation,
        gateway,
        version,
      ]),
    )
    .digest("hex");
  const origin = new URL(configuration.origin);
  if (origin.protocol !== "https:" || origin.origin !== configuration.origin)
    throw Error("Pinned storefront origin unavailable");
  return { credentials, bindingSecret, origin: origin.origin };
}
export async function merchantSessionConfiguration(
  scope: MedusaContainer,
  gateway: ConventionalGateway,
  sessionId: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const vault = vaultConfiguration(env),
    pin = await dbFor(scope)("merchant_payment_session")
      .where({
        session_id: sessionId,
        installation_id: vault.installation,
        gateway,
        environment: "test",
      })
      .first();
  if (!pin) throw Error("Pinned merchant payment session unavailable");
  const options = await merchantVersionOptions(
    scope,
    gateway,
    pin.credential_version_id,
    pin.configuration,
    env,
  );
  return { pin, ...options };
}
export async function selectedMerchantConfiguration(
  scope: MedusaContainer,
  expected: ConventionalGateway,
  env: NodeJS.ProcessEnv = process.env,
) {
  const { vault, configuration } = merchantCheckoutInstallation(env),
    row = await dbFor(scope)("merchant_payment_selection")
      .where({
        installation_id: vault.installation,
        state: "enabled",
        gateway: expected,
      })
      .first();
  if (!row) throw Error("Merchant gateway not enabled");
  return merchantVersionOptions(
    scope,
    expected,
    row.credential_version_id,
    configuration,
    env,
  );
}
export function merchantVerificationId() {
  return "mgv_" + randomUUID().replace(/-/g, "");
}
