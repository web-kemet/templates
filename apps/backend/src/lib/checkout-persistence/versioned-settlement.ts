import { pinnedInvoiceOptions } from "./invoice-configuration";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import NowpaymentsProvider from "../../modules/nowpayments/service";
import { ledger } from "../payment-ledger";
import {
  openCredential,
  vaultConfiguration,
} from "../payment-connection/vault";
import {
  lockAdmissionConnectionVersion,
  type AdmissionConnectionVersion,
} from "./connection-version";
import type { FreshNowpaymentsSettlement } from "./settlement-evidence";

// Process-local provenance, not a durable token. After restart a new provider read is
// required to validate settlement, NOT permission to replay dispatched order creation.
// Never reconstruct authorization by deserializing an old evidence record.
const internalReads = new WeakSet<object>();
const nativeSessionData = new WeakMap<object, string>();
function signedProjection(value: Record<string, unknown>) {
  return JSON.stringify([
    value.attempt_id,
    value.session_id,
    value.account_hash,
    value.signature,
  ]);
}
export function assertInternalSettlementSessionData(
  evidence: unknown,
  data: unknown,
): void {
  assertInternalVersionedSettlementRead(evidence);
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    nativeSessionData.get(evidence as object) !==
      signedProjection(data as Record<string, unknown>)
  )
    throw Error("Native settlement session data changed");
}

export function assertInternalVersionedSettlementRead(value: unknown): void {
  if (!value || typeof value !== "object" || !internalReads.has(value))
    throw Error("Settlement evidence is not an internal fresh read");
}

type InstallationOptions = Omit<
  ConstructorParameters<typeof NowpaymentsProvider>[1],
  "apiKey"
>;
type Input = Parameters<NowpaymentsProvider["verifySettlementForAdmission"]>[0];
export type VersionedAdmissionSettlementResult =
  | {
      status: "verified";
      evidence: Readonly<{
        schema: "nowpayments-versioned-settlement-read-v1";
        connection: AdmissionConnectionVersion;
        settlement: FreshNowpaymentsSettlement;
      }>;
    }
  | { status: "pending" | "review"; evidence: null };

/**
 * Internal, read-only coordinator groundwork, not an HTTP command or activation path.
 * Resolves the actual API key from the locked immutable vault version (never env API key),
 * releases DB locks before provider GET, then re-locks/rechecks the same enabled version.
 * No invoice/order/payment writes, automatic retries or stale-key fallback are permitted.
 *
 * Installation options are trusted server config, not request data. Their per-invoice
 * persistence and draining/rotation policy are still separate unfinished requirements.
 * The final coordinator MUST retain/revalidate these identities under its commit locks:
 * the final recheck here alone cannot close the post-read/pre-admission race.
 */
export async function readVersionedAdmissionSettlement(
  scope: MedusaContainer,
  installationOptions: InstallationOptions,
  input: Input,
  env: NodeJS.ProcessEnv = process.env,
): Promise<VersionedAdmissionSettlementResult> {
  try {
    const readInput = { ...input, data: { ...input.data } };
    const sessionProjection = signedProjection(readInput.data);
    const vault = vaultConfiguration(env);
    const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
    const captured = await db.transaction(async (trx) => {
      await trx.raw("set local lock_timeout='5s'");
      const connection = await lockAdmissionConnectionVersion(
        trx,
        vault.installation,
        undefined,
        (await trx("gateway_invoice_configuration")
          .where({ session_id: readInput.session_id })
          .first())
          ? readInput.session_id
          : undefined,
      );
      // Metadata function deliberately cannot see ciphertext; only this server-side
      // resolver selects the one field needed, while that same immutable row is locked.
      const credential = await trx("gateway_credential_version")
        .select("sealed_api_key")
        .where({ id: connection.credential_version_id })
        .first();
      if (
        !credential ||
        credential.sealed_api_key?.key_id !== connection.vault_key_id
      )
        throw Error("Credential version unavailable");
      const apiKey = openCredential(
        credential.sealed_api_key,
        {
          installation: connection.installation_id,
          version: connection.credential_version_id,
          field: "api_key",
        },
        env,
      );
      const bound = await trx("gateway_invoice_configuration")
        .where({ session_id: readInput.session_id })
        .first();
      const selectedOptions = bound
        ? (await pinnedInvoiceOptions(trx, readInput.session_id, env)).options
        : installationOptions;
      return { connection, apiKey, selectedOptions, bound: !!bound };
    });
    const provider = new NowpaymentsProvider(
      {
        paymentLedger: ledger(scope),
        locking: scope.resolve(Modules.LOCKING),
      },
      {
        apiKey: captured.apiKey,
        accountHash: captured.selectedOptions.accountHash,
        bindingSecret: captured.selectedOptions.bindingSecret,
        ipnCallbackUrl: captured.selectedOptions.ipnCallbackUrl,
        successUrl: captured.selectedOptions.successUrl,
        cancelUrl: captured.selectedOptions.cancelUrl,
        payCurrency: captured.selectedOptions.payCurrency,
        fiatCurrencies: [...captured.selectedOptions.fiatCurrencies],
      },
    );
    const result = await provider.verifySettlementForAdmission(readInput);
    await db.transaction(async (trx) => {
      await trx.raw("set local lock_timeout='5s'");
      await lockAdmissionConnectionVersion(
        trx,
        vault.installation,
        captured.connection,
        captured.bound ? readInput.session_id : undefined,
      );
    });
    if (result.status !== "verified") return result;
    const evidence = Object.freeze({
      schema: "nowpayments-versioned-settlement-read-v1" as const,
      connection: captured.connection,
      settlement: result.evidence,
    });
    internalReads.add(evidence);
    nativeSessionData.set(evidence, sessionProjection);
    return { status: "verified", evidence };
  } catch {
    // No provider payload, credentials, ciphertext or configuration detail in failures.
    throw Error("Versioned settlement read unavailable");
  }
}
