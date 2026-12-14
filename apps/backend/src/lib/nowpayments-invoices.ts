import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  MedusaError,
  BigNumber,
  MathBN,
  Modules,
} from "@medusajs/framework/utils";
import { ledger } from "./payment-ledger";
import type {
  NowpaymentsClient,
  HostedInvoice,
} from "../integrations/nowpayments/client";

type Creation = {
  session_id: string;
  /** Stable installation account identifier hash, NOT the API key hash. */
  account_hash: string;
  amount_minor: string;
  currency: string;
  /** Exact provider ticker including network suffix, from an approved server allowlist. */
  pay_currency: string;
  /** Hash of trusted installation callbacks/mode/policy; changed config must conflict. */
  configuration_hash: string;
};
// Target shop currency precision only; no claim NOWPayments supports each currency.
export const nowpaymentsFiatPrecision: Readonly<Record<string, number>> = {
  usd: 2,
  eur: 2,
  gbp: 2,
  cad: 2,
  sar: 2,
  aed: 2,
  qar: 2,
  bhd: 3,
  omr: 3,
  jod: 3,
  try: 2,
};
function hash(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
function conflict(message: string): never {
  throw new MedusaError(MedusaError.Types.CONFLICT, message);
}
function checkoutUrl(value: string, id: string): string {
  const url = new URL(value);
  if (
    url.origin !== "https://nowpayments.io" ||
    url.username ||
    url.password ||
    url.pathname !== "/payment/" ||
    url.hash ||
    url.searchParams.get("iid") !== id ||
    [...url.searchParams.keys()].some((key) => key !== "iid")
  )
    conflict("Unexpected recorded checkout destination");
  return url.href;
}
/**
 * Internal only; no API route or provider registration calls this yet.
 * DB uniqueness admits one creation caller. There is NO automatic lease takeover:
 * a crashed/uncertain attempt requires reconciliation, never a blind second POST.
 */
async function createReservedInvoice(
  scope: MedusaContainer,
  input: Creation,
  client: Pick<NowpaymentsClient, "createInvoice">,
  signal?: AbortSignal,
): Promise<HostedInvoice> {
  const digits = nowpaymentsFiatPrecision[input.currency];
  if (
    !/^payses_[A-Za-z0-9]+$/.test(input.session_id) ||
    !/^[a-f0-9]{64}$/.test(input.account_hash) ||
    !/^[a-f0-9]{64}$/.test(input.configuration_hash) ||
    !/^[1-9][0-9]*$/.test(input.amount_minor) ||
    !Number.isSafeInteger(Number(input.amount_minor)) ||
    digits === undefined ||
    !/^[a-z0-9_]{1,40}$/.test(input.pay_currency)
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Invalid invoice creation reservation",
    );
  }
  const amount = new BigNumber(MathBN.div(input.amount_minor, 10 ** digits))
    .numeric;
  if (
    !Number.isFinite(amount) ||
    new BigNumber(MathBN.mult(String(amount), 10 ** digits)).numeric !==
      Number(input.amount_minor)
  )
    conflict("Invoice price cannot be represented exactly");
  const service = ledger(scope);
  // Provider + session is unique even if the merchant changes provider accounts.
  // The stored account/request hashes must match; switching accounts cannot reuse a session.
  const sessionKey = hash(["nowpayments", input.session_id]);
  const id = `gat_${sessionKey}`;
  const reference = `np_${sessionKey}`;
  const requestHash = hash([
    input.account_hash,
    input.session_id,
    input.amount_minor,
    input.currency,
    input.pay_currency,
    input.configuration_hash,
  ]);
  try {
    await service.createGatewayAttempts({
      id,
      session_key: sessionKey,
      provider: "nowpayments",
      account_hash: input.account_hash,
      session_id: input.session_id,
      request_hash: requestHash,
      reference,
      amount_minor: input.amount_minor,
      currency: input.currency,
      pay_currency: input.pay_currency,
      state: "creating",
    });
  } catch (error) {
    const [existing] = await service.listGatewayAttempts({ id }, { take: 1 });
    if (!existing) throw error;
    if (
      existing.request_hash !== requestHash ||
      existing.account_hash !== input.account_hash ||
      existing.reference !== reference
    )
      conflict(
        "Invoice creation inputs changed; reconcile the existing attempt",
      );
    if (
      existing.state === "ready" &&
      existing.invoice_id &&
      existing.checkout_url
    )
      return {
        id: existing.invoice_id,
        checkout_url: checkoutUrl(existing.checkout_url, existing.invoice_id),
        reference,
      };
    conflict(
      "Invoice creation is pending or uncertain; reconcile before retrying",
    );
  }
  try {
    signal?.throwIfAborted();
    const invoice = await client.createInvoice({
      amount,
      currency: input.currency,
      payCurrency: input.pay_currency,
      reference,
    });
    if (
      !/^[1-9][0-9]{0,39}$/.test(invoice.id) ||
      invoice.reference !== reference
    )
      conflict("Invoice creation result binding mismatch");
    const url = checkoutUrl(invoice.checkout_url, invoice.id);
    signal?.throwIfAborted();
    await service.updateGatewayAttempts({
      id,
      state: "ready",
      invoice_id: invoice.id,
      invoice_key: hash(["nowpayments", input.account_hash, invoice.id]),
      checkout_url: url,
    });
    return { id: invoice.id, checkout_url: url, reference };
  } catch (error) {
    // No raw errors/response/request snapshots persisted. Even if this write fails,
    // the original creating reservation still blocks a second invoice creation.
    try {
      signal?.throwIfAborted();
      await service.updateGatewayAttempts({ id, state: "needs_review" });
    } catch {}
    throw error;
  }
}

/** Shared with manual recovery; never run creation with process-local locks. */
export async function createOwnedNowpaymentsInvoice(
  scope: MedusaContainer,
  input: Creation,
  client: Pick<NowpaymentsClient, "createInvoice">,
): Promise<HostedInvoice> {
  if (!process.env.REDIS_URL)
    throw new Error("Invoice creation requires shared Redis locking");
  const key = `nowpayments:attempt:${hash(["nowpayments", input.session_id])}`;
  return scope.resolve(Modules.LOCKING).execute(
    key,
    async (signal?: AbortSignal) => {
      signal?.throwIfAborted();
      const result = await createReservedInvoice(scope, input, client, signal);
      signal?.throwIfAborted();
      return result;
    },
    { timeout: 5, expire: 60 },
  );
}
