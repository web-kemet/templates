import { parse as parseLossless } from "lossless-json";
import { canonicalCryptoAmount, compareCryptoAmounts } from "./settlement";
/** Server-only, unregistered transport. Never import into storefront/dashboard. */
export class NowpaymentsApiError extends Error {
  constructor(readonly status: number) {
    super(`NOWPayments API HTTP ${status}`);
  }
}
export class NowpaymentsTransportError extends Error {
  constructor() {
    super(
      "NOWPayments request failed; reconcile any uncertain write before retrying",
    );
  }
}
type Options = {
  apiKey: string;
  ipnCallbackUrl: string;
  successUrl: string;
  cancelUrl: string;
  fetch?: typeof fetch;
};
type InvoiceInput = {
  amount: number;
  currency: string;
  reference: string;
  payCurrency: string;
};
export type HostedInvoice = {
  id: string;
  checkout_url: string;
  reference: string;
};

function httpsUrl(value: string): string {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.hash ||
    url.search
  )
    throw new Error(
      "NOWPayments requires a fixed HTTPS callback without query or credentials",
    );
  return url.href;
}
function identifier(value: unknown): string {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0)
    return String(value);
  if (typeof value === "string" && /^[1-9][0-9]{0,39}$/.test(value))
    return value;
  throw new Error("Invalid NOWPayments resource identifier");
}
export class NowpaymentsClient {
  private readonly fetchImpl: typeof fetch;
  private readonly callback: string;
  private readonly success: string;
  private readonly cancel: string;
  private readonly apiKey: string;
  constructor(options: Options) {
    if (
      typeof options.apiKey !== "string" ||
      !/^[A-Za-z0-9_-]{16,256}$/.test(options.apiKey)
    )
      throw new Error("NOWPayments server API key required");
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.callback = httpsUrl(options.ipnCallbackUrl);
    this.success = httpsUrl(options.successUrl);
    this.cancel = httpsUrl(options.cancelUrl);
  }
  async currencies(): Promise<string[]> {
    const data = await this.request("/currencies");
    if (
      !Array.isArray(data.currencies) ||
      data.currencies.length > 10000 ||
      data.currencies.some(
        (item) => typeof item !== "string" || !/^[a-z0-9_]{1,40}$/.test(item),
      )
    )
      throw new Error("Invalid NOWPayments currencies response");
    return [...new Set(data.currencies as string[])];
  }
  async createInvoice(input: InvoiceInput): Promise<HostedInvoice> {
    // Caller MUST supply server-owned price/reference and an installation-approved
    // exact asset/network ticker; catalog discovery is not eligibility approval.
    if (
      !Number.isFinite(input.amount) ||
      input.amount <= 0 ||
      input.amount > Number.MAX_SAFE_INTEGER / 1000 ||
      !/^[a-z]{3}$/.test(input.currency) ||
      !/^[A-Za-z0-9_-]{1,100}$/.test(input.reference) ||
      !/^[a-z0-9_]{1,40}$/.test(input.payCurrency)
    )
      throw new Error("Invalid NOWPayments invoice input");
    const data = await this.request("/invoice", {
      price_amount: input.amount,
      price_currency: input.currency,
      pay_currency: input.payCurrency,
      order_id: input.reference,
      ipn_callback_url: this.callback,
      success_url: this.success,
      cancel_url: this.cancel,
    });
    const id = identifier(data.id);
    if (
      data.order_id !== input.reference ||
      compareCryptoAmounts(data.price_amount, String(input.amount)) !== 0 ||
      data.price_currency !== input.currency ||
      typeof data.invoice_url !== "string"
    )
      throw new Error("NOWPayments invoice binding mismatch");
    const checkout = new URL(data.invoice_url);
    if (
      checkout.origin !== "https://nowpayments.io" ||
      checkout.username ||
      checkout.password ||
      checkout.hash ||
      checkout.pathname !== "/payment/" ||
      checkout.searchParams.get("iid") !== id ||
      [...checkout.searchParams.keys()].some((key) => key !== "iid")
    )
      throw new Error("Unexpected NOWPayments checkout destination");
    return { id, checkout_url: checkout.href, reference: input.reference };
  }
  async payment(paymentId: string) {
    const id = identifier(paymentId);
    const data = await this.request(`/payment/${id}`);
    if (
      identifier(data.payment_id) !== id ||
      typeof data.payment_status !== "string" ||
      ![
        "waiting",
        "confirming",
        "confirmed",
        "sending",
        "partially_paid",
        "finished",
        "failed",
        "refunded",
        "expired",
      ].includes(data.payment_status)
    )
      throw new Error("Invalid NOWPayments payment response");
    // Return an allowlisted internal projection, not raw customer/payout-wallet data.
    if (
      typeof data.order_id !== "string" ||
      !/^[A-Za-z0-9_-]{1,100}$/.test(data.order_id) ||
      typeof data.price_currency !== "string" ||
      typeof data.pay_currency !== "string" ||
      !Number.isFinite(Number(data.price_amount)) ||
      Number(data.price_amount) <= 0
    )
      throw new Error("Incomplete NOWPayments payment response");
    return {
      id,
      status: data.payment_status,
      reference: data.order_id,
      price_currency: data.price_currency,
      price_amount: String(data.price_amount),
      pay_currency: data.pay_currency,
      invoice_id: data.invoice_id == null ? null : identifier(data.invoice_id),
      pay_amount: canonicalCryptoAmount(data.pay_amount),
      actually_paid: canonicalCryptoAmount(data.actually_paid),
    };
  }
  private async request(
    path: string,
    body?: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await this.fetchImpl(`https://api.nowpayments.io/v1${path}`, {
        method: body ? "POST" : "GET",
        redirect: "error",
        cache: "no-store",
        headers: {
          "x-api-key": this.apiKey,
          Accept: "application/json",
          ...(body && { "Content-Type": "application/json" }),
        },
        ...(body && { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new NowpaymentsTransportError();
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new NowpaymentsApiError(response.status);
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("Empty NOWPayments response");
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 262144) {
          await reader.cancel();
          throw new Error("Response too large");
        }
        chunks.push(value);
      }
    } catch {
      throw new Error("NOWPayments response failed or exceeded size limit");
    } finally {
      reader.releaseLock();
    }
    let data: unknown;
    try {
      data = parseLossless(
        Buffer.concat(chunks).toString("utf8"),
        undefined,
        (value) => value,
      );
    } catch {
      throw new Error("Invalid NOWPayments JSON response");
    }
    if (!data || typeof data !== "object" || Array.isArray(data))
      throw new Error("Invalid NOWPayments response object");
    return data as Record<string, unknown>;
  }
}
