import { setTimeout as sleep } from "node:timers/promises";
import type {
  CreatePaymentIntentParams,
  MoyasarPayment,
  MoyasarPaymentIntent,
} from "./types";

export interface MoyasarClientConfig {
  secretKey: string;
  timeoutMs?: number;
  maxNetworkRetries?: number;
  fetch?: typeof fetch;
}

export interface MoyasarApiErrorBody {
  type?: string;
  message?: string;
  errors?: unknown;
}

export class MoyasarApiError extends Error {
  readonly status: number;
  readonly type: string | undefined;
  readonly errors: unknown;

  constructor(status: number, body: MoyasarApiErrorBody | undefined) {
    super(`Moyasar API responded with HTTP ${status}`);
    this.name = "MoyasarApiError";
    this.status = status;
    // Do not expose upstream response fields: they may contain sensitive input.
    this.type = undefined;
    this.errors = undefined;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isRetryable(): boolean {
    return this.status === 429 || this.status >= 500;
  }
}

export class MoyasarNetworkError extends Error {
  constructor(_cause: unknown) {
    super(
      "Moyasar request failed or timed out; payment outcome may be unknown",
    );
    this.name = "MoyasarNetworkError";
  }
}

type Method = "GET" | "POST";

interface RequestOptions {
  body?: Record<string, unknown>;
}

const DEFAULT_BASE_URL = "https://api.moyasar.com";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 2;

export class MoyasarClient {
  private readonly baseUrl: string;
  private readonly authorization: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;
  private readonly userAgent: string;

  constructor(config: MoyasarClientConfig) {
    if (!/^sk_(test|live)_[A-Za-z0-9_-]+$/.test(config.secretKey)) {
      throw new Error("Moyasar requires a server-side test or live secret key");
    }
    if (
      config.timeoutMs !== undefined &&
      (!Number.isInteger(config.timeoutMs) ||
        config.timeoutMs < 100 ||
        config.timeoutMs > 60_000)
    ) {
      throw new Error(
        "Moyasar timeout must be an integer between 100 and 60000 ms",
      );
    }
    if (
      config.maxNetworkRetries !== undefined &&
      (!Number.isInteger(config.maxNetworkRetries) ||
        config.maxNetworkRetries < 0 ||
        config.maxNetworkRetries > 3)
    ) {
      throw new Error(
        "Moyasar read retries must be an integer between 0 and 3",
      );
    }
    this.baseUrl = DEFAULT_BASE_URL;
    this.authorization = `Basic ${Buffer.from(`${config.secretKey}:`).toString("base64")}`;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = config.maxNetworkRetries ?? DEFAULT_MAX_RETRIES;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.userAgent = "merchant-moyasar-integration";
  }

  createPaymentIntent(
    params: CreatePaymentIntentParams,
  ): Promise<MoyasarPaymentIntent> {
    minorAmount(params.amount);
    currency(params.currency);
    callback(params.callback_url);
    return this.request("POST", "/v1/payment_intents", {
      body: {
        amount: params.amount,
        currency: params.currency,
        ...(params.description !== undefined && {
          description: params.description,
        }),
        ...(params.callback_url !== undefined && {
          callback_url: params.callback_url,
        }),
      },
      // Creation is not retried without a durable idempotency contract.
    });
  }

  retrievePaymentIntent(id: string): Promise<MoyasarPaymentIntent> {
    return this.request(
      "GET",
      `/v1/payment_intents/${encodeURIComponent(paymentId(id))}`,
    );
  }

  cancelPaymentIntent(id: string): Promise<MoyasarPaymentIntent> {
    return this.request(
      "POST",
      `/v1/payment_intents/${encodeURIComponent(paymentId(id))}/cancel`,
      {},
    );
  }

  retrievePayment(id: string): Promise<MoyasarPayment> {
    return this.request(
      "GET",
      `/v1/payments/${encodeURIComponent(paymentId(id))}`,
    );
  }

  capturePayment(id: string, amount?: number): Promise<MoyasarPayment> {
    if (amount !== undefined) minorAmount(amount);
    return this.request(
      "POST",
      `/v1/payments/${encodeURIComponent(paymentId(id))}/capture`,
      {
        body: amount === undefined ? {} : { amount },
      },
    );
  }

  voidPayment(id: string): Promise<MoyasarPayment> {
    return this.request(
      "POST",
      `/v1/payments/${encodeURIComponent(paymentId(id))}/void`,
    );
  }

  refundPayment(id: string, amount?: number): Promise<MoyasarPayment> {
    if (amount !== undefined) minorAmount(amount);
    return this.request(
      "POST",
      `/v1/payments/${encodeURIComponent(paymentId(id))}/refund`,
      {
        body: amount === undefined ? {} : { amount },
      },
    );
  }

  private async request<T>(
    method: Method,
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    // Never blindly retry monetary or intent mutations.
    const retryable = method === "GET";
    const attempts = retryable ? this.maxRetries + 1 : 1;

    for (let attempt = 1; ; attempt++) {
      try {
        return await this.send<T>(method, path, options.body);
      } catch (error) {
        const transient =
          error instanceof MoyasarNetworkError ||
          (error instanceof MoyasarApiError && error.isRetryable);

        if (!transient || attempt >= attempts) {
          throw error;
        }

        await sleep(backoff(attempt));
      }
    }
  }

  private async send<T>(
    method: Method,
    path: string,
    body: Record<string, unknown> | undefined,
  ): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        redirect: "error",
        cache: "no-store",
        headers: {
          Authorization: this.authorization,
          Accept: "application/json",
          "User-Agent": this.userAgent,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new MoyasarNetworkError(error);
    }

    if (!response.ok) {
      await response.body?.cancel();
      throw new MoyasarApiError(response.status, undefined);
    }
    // Bound both declared and streamed response size, including chunked bodies.
    if (Number(response.headers.get("content-length") || 0) > 262144) {
      await response.body?.cancel();
      throw new Error("Moyasar response exceeds size limit");
    }
    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 262144) {
            await reader.cancel();
            throw new Error("Moyasar response exceeds size limit");
          }
          chunks.push(value);
        }
      } catch {
        throw new MoyasarNetworkError(undefined);
      } finally {
        reader.releaseLock();
      }
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      throw new Error("Moyasar returned an invalid JSON response");
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Moyasar returned an invalid response object");
    }

    const record = parsed as Record<string, unknown>;
    if (
      typeof record.id !== "string" ||
      typeof record.status !== "string" ||
      typeof record.amount !== "number" ||
      typeof record.currency !== "string"
    ) {
      throw new Error("Moyasar response is missing required resource fields");
    }
    paymentId(record.id);
    minorAmount(record.amount);
    currency(record.currency);
    if (path.startsWith("/v1/payment_intents")) {
      if (!["created", "fulfilled", "canceled"].includes(record.status))
        throw new Error("Unknown Moyasar intent status");
      // Retrieve/cancel responses may not return a client secret; callers must
      // retain the original one. Creation requires it before rendering any form.
      if (
        path === "/v1/payment_intents" &&
        (typeof record.client_secret !== "string" ||
          !record.client_secret ||
          typeof record.expires_at !== "string" ||
          !Number.isFinite(Date.parse(record.expires_at)))
      ) {
        throw new Error("Moyasar intent response is incomplete");
      }
    } else if (
      ![
        "initiated",
        "pending",
        "paid",
        "authorized",
        "captured",
        "failed",
        "voided",
        "refunded",
        "verified",
        "expired",
      ].includes(record.status)
    ) {
      throw new Error("Unknown Moyasar payment status");
    }
    const expectedId = path.split("/")[3];
    if (expectedId && record.id !== decodeURIComponent(expectedId))
      throw new Error("Moyasar response resource mismatch");
    return parsed as T;
  }
}

function backoff(attempt: number): number {
  const base = 250 * 2 ** (attempt - 1);
  return base / 2 + Math.random() * (base / 2);
}

function paymentId(value: string): string {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,160}$/.test(value)) {
    throw new Error("Invalid Moyasar resource identifier");
  }
  return value;
}
function minorAmount(value: number): void {
  if (!Number.isSafeInteger(value) || value <= 0)
    throw new Error("Amount must be a positive safe integer in minor units");
}
function currency(value: string): void {
  if (!["SAR", "AED", "BHD", "KWD", "QAR", "USD"].includes(value))
    throw new Error("Unsupported Moyasar currency");
}
function callback(value: string | undefined): void {
  if (value === undefined) return;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid Moyasar callback URL");
  }
  if (url.protocol !== "https:" || url.username || url.password || url.hash)
    throw new Error(
      "Moyasar callback requires HTTPS without user info or fragment",
    );
  // The future adapter must construct this URL from trusted installation settings,
  // never accept a shopper-controlled return destination.
}
