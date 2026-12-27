import { randomBytes } from "node:crypto";
import { vaultConfiguration } from "./vault";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  readMerchantGatewayVersion,
  type ConventionalGateway,
  type GatewayEnvironment,
  gatewayDraftIdentity,
} from "./gateway-drafts";
import {
  merchantCheckoutInstallation,
  merchantVerificationId,
} from "./merchant-checkout";
import { iyzicoAuthorization } from "../../integrations/iyzico/client";
export async function probeConventionalAccount(
  gateway: ConventionalGateway,
  credentials: Record<string, string>,
  transport: typeof fetch = fetch,
  environment: GatewayEnvironment = "test",
): Promise<"read_confirmed" | "read_rejected" | "unavailable"> {
  gatewayDraftIdentity(gateway, environment);
  if (
    gateway !== "iyzico" &&
    !new RegExp(`^sk_${environment}_[A-Za-z0-9]+$`).test(
      credentials.secret_key || "",
    )
  )
    return "read_rejected";
  let url: string,
    body: string | undefined,
    authorization: string,
    randomKey: string | undefined;
  if (gateway === "stripe") {
    url = "https://api.stripe.com/v1/balance";
    authorization =
      "Basic " + Buffer.from(credentials.secret_key + ":").toString("base64");
  } else if (gateway === "moyasar") {
    url = "https://api.moyasar.com/v1/payments?per=1";
    authorization =
      "Basic " + Buffer.from(credentials.secret_key + ":").toString("base64");
  } else {
    const path = "/payment/bin/check",
      nonce = randomBytes(24).toString("hex");
    randomKey = nonce;
    url =
      (environment === "test"
        ? "https://sandbox-api.iyzipay.com"
        : "https://api.iyzipay.com") + path;
    body = JSON.stringify({
      locale: "en",
      conversationId: nonce,
      binNumber: "554960",
    });
    authorization = iyzicoAuthorization(
      credentials.api_key,
      credentials.secret_key,
      path,
      body,
      nonce,
    );
  }
  try {
    const response = await transport(url, {
      method: body ? "POST" : "GET",
      headers: {
        Accept: "application/json",
        Authorization: authorization,
        ...(randomKey ? { "x-iyzi-rnd": randomKey } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body,
      redirect: "error",
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(10000),
    });
    if (response.status !== 200) {
      await response.body?.cancel();
      return [401, 403].includes(response.status)
        ? "read_rejected"
        : "unavailable";
    }
    if (
      !response.body ||
      !/^application\/json(?:;|$)/i.test(
        response.headers.get("content-type") || "",
      )
    ) {
      await response.body?.cancel();
      return "unavailable";
    }
    const reader = response.body.getReader();
    let bytes = 0;
    const chunks: Uint8Array[] = [];
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        bytes += part.value.byteLength;
        if (bytes > 65536) {
          await reader.cancel();
          return "unavailable";
        }
        chunks.push(part.value);
      }
    } finally {
      reader.releaseLock();
    }
    const result = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (gateway === "stripe")
      return result?.object === "balance" &&
        result.livemode === (environment === "live") &&
        Array.isArray(result.available) &&
        Array.isArray(result.pending)
        ? "read_confirmed"
        : "unavailable";
    if (gateway === "moyasar")
      return Array.isArray(result?.payments) && result.payments.length <= 1
        ? "read_confirmed"
        : "unavailable";
    return result?.status === "success" &&
      String(result.binNumber) === "554960" &&
      result.conversationId === JSON.parse(body!).conversationId
      ? "read_confirmed"
      : result?.status === "failure"
        ? "read_rejected"
        : "unavailable";
  } catch {
    return "unavailable";
  }
}
/** Authenticated read access only, NOT wallet approval, webhook/domain or key-pair verification. */
export async function verifyMerchantGateway(
  scope: MedusaContainer,
  gateway: ConventionalGateway,
  actor: string,
  revision: number,
  env: NodeJS.ProcessEnv = process.env,
  transport: typeof fetch = fetch,
  environment: GatewayEnvironment = "test",
) {
  gatewayDraftIdentity(gateway, environment);
  const vault =
    environment === "test"
      ? merchantCheckoutInstallation(env).vault
      : vaultConfiguration(env);
  if (
    environment === "live" &&
    env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED !== "true"
  )
    throw Error("Account checks are not installed");
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !Number.isSafeInteger(revision) ||
    revision < 1
  )
    throw Error("Invalid account verification command");
  const draft = await db("merchant_gateway_draft")
    .where({ gateway, environment, state: "configured", revision })
    .first();
  if (!draft) throw Error("Gateway draft changed");
  const credentials = await readMerchantGatewayVersion(
    scope,
    gateway,
    environment,
    draft.credential_version_id,
    env,
  );
  const result = await probeConventionalAccount(
    gateway,
    credentials,
    transport,
    environment,
  );
  await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    const fresh = await trx("merchant_gateway_draft")
      .where({ gateway, environment })
      .forUpdate()
      .first();
    if (
      !fresh ||
      fresh.state !== "configured" ||
      fresh.revision !== revision ||
      fresh.credential_version_id !== draft.credential_version_id
    )
      throw Error("Gateway changed during verification");
    await trx("merchant_gateway_verification").insert({
      id: merchantVerificationId(),
      installation_id: vault.installation,
      gateway,
      environment,
      credential_version_id: draft.credential_version_id,
      actor_id: actor,
      result,
    });
  });
  return { gateway, environment, result, scope: "account_read_only" };
}
