import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
/** Fixed-origin Checkout Form API transport. No public route or provider registration. */
export type IyzicoEnvironment = "test" | "live";
export type IyzicoAddress = {
  contactName: string;
  city: string;
  country: string;
  address: string;
  zipCode?: string;
};
export type IyzicoBuyer = {
  id: string;
  name: string;
  surname: string;
  email: string;
  identityNumber: string;
  registrationAddress: string;
  city: string;
  country: string;
  ip: string;
  gsmNumber?: string;
  zipCode?: string;
};
export type IyzicoCheckoutInput = {
  reference: string;
  basketId: string;
  amount: string;
  currency: string;
  buyer: IyzicoBuyer;
  billingAddress: IyzicoAddress;
  shippingAddress: IyzicoAddress;
  items: {
    id: string;
    name: string;
    category1: string;
    itemType: "PHYSICAL" | "VIRTUAL";
    price: string;
  }[];
};
const paths = {
  initialize: "/payment/iyzipos/checkoutform/initialize/auth/ecom",
  retrieve: "/payment/iyzipos/checkoutform/auth/ecom/detail",
  refundV2: "/v2/payment/refund",
} as const;
function text(value: unknown, max = 256): string {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max ||
    /[\x00-\x1f\x7f]/.test(value)
  )
    throw Error("Invalid iyzico input");
  return value;
}
function identifier(value: unknown): string {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(value))
    throw Error("Invalid iyzico identifier");
  return value;
}
export function iyzicoMinorUnits(value: unknown): bigint {
  const s =
    typeof value === "number" && Number.isFinite(value) ? String(value) : value;
  if (typeof s !== "string" || !/^(0|[1-9][0-9]{0,10})(\.[0-9]{1,2})?$/.test(s))
    throw Error("Invalid iyzico amount");
  const [whole, fraction = ""] = s.split(".");
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (result <= 0n) throw Error("Invalid iyzico amount");
  return result;
}
function currency(value: unknown): string {
  if (
    typeof value !== "string" ||
    !["TRY", "USD", "EUR", "GBP"].includes(value)
  )
    throw Error("Unsupported iyzico currency");
  return value;
}
function address(value: IyzicoAddress) {
  return {
    contactName: text(value?.contactName),
    city: text(value?.city),
    country: text(value?.country),
    address: text(value?.address, 1000),
    ...(value?.zipCode ? { zipCode: text(value.zipCode, 32) } : {}),
  };
}
function buyer(value: IyzicoBuyer) {
  if (
    !value ||
    !isIP(value.ip) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email) ||
    !/^[0-9]{5,20}$/.test(value.identityNumber)
  )
    throw Error("Incomplete iyzico buyer");
  return {
    id: identifier(value.id),
    name: text(value.name),
    surname: text(value.surname),
    email: text(value.email),
    identityNumber: value.identityNumber,
    registrationAddress: text(value.registrationAddress, 1000),
    city: text(value.city),
    country: text(value.country),
    ip: value.ip,
    ...(value.gsmNumber ? { gsmNumber: text(value.gsmNumber, 32) } : {}),
    ...(value.zipCode ? { zipCode: text(value.zipCode, 32) } : {}),
  };
}
/** Mirrors the official IYZWSv2 protocol; signs the exact request bytes sent. */
export function iyzicoAuthorization(
  apiKey: string,
  secretKey: string,
  path: string,
  body: string,
  nonce: string,
) {
  const signature = createHmac("sha256", secretKey)
    .update(nonce + path + body)
    .digest("hex");
  return (
    "IYZWSv2 " +
    Buffer.from(
      `apiKey:${apiKey}&randomKey:${nonce}&signature:${signature}`,
    ).toString("base64")
  );
}
export function verifyIyzicoSignature(
  secret: string,
  values: unknown[],
  signature: unknown,
) {
  if (
    typeof signature !== "string" ||
    !/^[a-f0-9]{64}$/.test(signature) ||
    values.some(
      (v) =>
        (typeof v !== "string" && typeof v !== "number") ||
        String(v).includes(":"),
    )
  )
    throw Error("Invalid iyzico response signature");
  const expected = createHmac("sha256", secret)
    .update(values.join(":"))
    .digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex")))
    throw Error("Invalid iyzico response signature");
}
export class IyzicoRequestError extends Error {
  constructor() {
    super(
      "iyzico request failed or could not be verified; reconcile an uncertain write before retrying",
    );
  }
}
export class IyzicoClient {
  private readonly apiKey: string;
  private readonly secretKey: string;
  private readonly origin: string;
  private readonly callback: string;
  private readonly fetchImpl: typeof fetch;
  private readonly locale: "en" | "tr";
  private readonly environment: IyzicoEnvironment;
  constructor(options: {
    apiKey: string;
    secretKey: string;
    environment: IyzicoEnvironment;
    callbackUrl: string;
    locale?: "en" | "tr";
    fetch?: typeof fetch;
  }) {
    if (
      !options ||
      !["test", "live"].includes(options.environment) ||
      !/^[A-Za-z0-9_-]{8,256}$/.test(options.apiKey) ||
      !/^[A-Za-z0-9_-]{8,256}$/.test(options.secretKey) ||
      options.apiKey === options.secretKey ||
      (options.locale !== undefined && !["en", "tr"].includes(options.locale))
    )
      throw Error("Invalid iyzico server configuration");
    let callback: URL;
    try {
      callback = new URL(options.callbackUrl);
      if (
        callback.protocol !== "https:" ||
        callback.username ||
        callback.password ||
        callback.search ||
        callback.hash
      )
        throw Error();
    } catch {
      throw Error("Fixed iyzico HTTPS callback required");
    }
    this.apiKey = options.apiKey;
    this.secretKey = options.secretKey;
    this.callback = callback.href;
    this.environment = options.environment;
    this.origin =
      options.environment === "test"
        ? "https://sandbox-api.iyzipay.com"
        : "https://api.iyzipay.com";
    this.locale = options.locale ?? "en";
    this.fetchImpl = options.fetch ?? globalThis.fetch;
  }
  async initialize(input: IyzicoCheckoutInput) {
    const reference = identifier(input?.reference),
      basketId = identifier(input?.basketId),
      amount = iyzicoMinorUnits(input?.amount),
      code = currency(input?.currency);
    if (
      !Array.isArray(input.items) ||
      input.items.length < 1 ||
      input.items.length > 100
    )
      throw Error("Invalid iyzico basket");
    const items = input.items.map((item) => {
      if (!item || !["PHYSICAL", "VIRTUAL"].includes(item.itemType))
        throw Error("Invalid iyzico basket");
      iyzicoMinorUnits(item.price);
      return {
        id: identifier(item.id),
        name: text(item.name),
        category1: text(item.category1),
        itemType: item.itemType,
        price: item.price,
      };
    });
    if (
      items.reduce((sum, item) => sum + iyzicoMinorUnits(item.price), 0n) !==
        amount ||
      new Set(items.map((item) => item.id)).size !== items.length
    )
      throw Error("iyzico basket total mismatch");
    const request = {
      locale: this.locale,
      conversationId: reference,
      price: input.amount,
      paidPrice: input.amount,
      currency: code,
      basketId,
      paymentGroup: "PRODUCT",
      callbackUrl: this.callback,
      enabledInstallments: [1],
      buyer: buyer(input.buyer),
      shippingAddress: address(input.shippingAddress),
      billingAddress: address(input.billingAddress),
      basketItems: items,
    };
    const result = await this.request(paths.initialize, request);
    try {
      if (result.status !== "success" || result.conversationId !== reference)
        throw Error();
      const token = identifier(result.token);
      verifyIyzicoSignature(
        this.secretKey,
        [reference, token],
        result.signature,
      );
      const checkout = new URL(text(result.paymentPageUrl, 2048));
      const origins =
        this.environment === "test"
          ? [
              "https://sandbox-cpp.iyzipay.com",
              "https://sandbox-api.iyzipay.com",
            ]
          : ["https://cpp.iyzipay.com", "https://api.iyzipay.com"];
      if (
        !origins.includes(checkout.origin) ||
        checkout.username ||
        checkout.password ||
        checkout.hash ||
        (checkout.searchParams.has("token") &&
          checkout.searchParams.get("token") !== token)
      )
        throw Error();
      // Do not retain/return checkoutFormContent, arbitrary scripts, buyer/card or raw response data.
      return {
        token,
        reference,
        basket_id: basketId,
        checkout_url: checkout.href,
        amount_minor: amount.toString(),
        currency: code,
      };
    } catch {
      throw new IyzicoRequestError();
    }
  }
  async retrieve(expected: {
    token: string;
    reference: string;
    basket_id: string;
    amount_minor: string;
    currency: string;
  }) {
    const binding = {
      token: identifier(expected?.token),
      reference: identifier(expected?.reference),
      basket_id: identifier(expected?.basket_id),
      currency: currency(expected?.currency),
      amount_minor: expected?.amount_minor,
    };
    if (
      typeof binding.amount_minor !== "string" ||
      !/^[1-9][0-9]{0,12}$/.test(binding.amount_minor)
    )
      throw Error("Invalid iyzico binding");
    const result = await this.request(paths.retrieve, {
      locale: this.locale,
      conversationId: binding.reference,
      token: binding.token,
    });
    try {
      if (
        result.status !== "success" ||
        result.conversationId !== binding.reference ||
        result.basketId !== binding.basket_id ||
        result.token !== binding.token ||
        result.currency !== binding.currency ||
        iyzicoMinorUnits(result.price).toString() !== binding.amount_minor ||
        iyzicoMinorUnits(result.paidPrice).toString() !== binding.amount_minor
      )
        throw Error();
      const paymentId = identifier(result.paymentId);
      verifyIyzicoSignature(
        this.secretKey,
        [
          result.paymentStatus,
          paymentId,
          result.currency,
          result.basketId,
          result.conversationId,
          result.paidPrice,
          result.price,
          result.token,
        ],
        result.signature,
      );
      if (
        !["SUCCESS", "FAILURE"].includes(String(result.paymentStatus)) ||
        ![-1, 0, 1].includes(Number(result.fraudStatus))
      )
        throw Error();
      // An initialized form / browser return is never payment evidence. Fraud review is not paid.
      return {
        payment_id: paymentId,
        ...binding,
        status: result.paymentStatus as "SUCCESS" | "FAILURE",
        fraud_status: Number(result.fraudStatus),
        settled: result.paymentStatus === "SUCCESS" && result.fraudStatus === 1,
      };
    } catch {
      throw new IyzicoRequestError();
    }
  }
  /** Official payment-level Refund V2. No request retry: conversationId is a
   * correlation ID, not a documented provider idempotency guarantee. */
  async refund(input: {
    reference: string;
    payment_id: string;
    amount: string;
    currency: string;
    ip: string;
  }) {
    const reference = identifier(input.reference),
      paymentId = identifier(input.payment_id),
      amount = iyzicoMinorUnits(input.amount),
      code = currency(input.currency);
    if (!isIP(input.ip))
      throw Error("Trusted iyzico refund request IP required");
    const result = await this.request(paths.refundV2, {
      locale: this.locale,
      conversationId: reference,
      paymentId,
      price: input.amount,
      currency: code,
      ip: input.ip,
    });
    try {
      if (
        result.status !== "success" ||
        result.conversationId !== reference ||
        result.paymentId !== paymentId ||
        result.currency !== code ||
        iyzicoMinorUnits(result.price) !== amount
      )
        throw Error();
      verifyIyzicoSignature(
        this.secretKey,
        [paymentId, reference],
        result.signature,
      );
      return {
        reference,
        payment_id: paymentId,
        amount_minor: amount.toString(),
        currency: code,
      };
    } catch {
      throw new IyzicoRequestError();
    }
  }
  private async request(
    path: string,
    input: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const body = JSON.stringify(input),
      nonce = randomBytes(24).toString("hex");
    if (Buffer.byteLength(body) > 65536)
      throw Error("iyzico request too large");
    try {
      const response = await this.fetchImpl(this.origin + path, {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "x-iyzi-rnd": nonce,
          Authorization: iyzicoAuthorization(
            this.apiKey,
            this.secretKey,
            path,
            body,
            nonce,
          ),
        },
        body,
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw Error();
      }
      const reader = response.body?.getReader();
      if (!reader) throw Error();
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > 262144) {
            await reader.cancel();
            throw Error();
          }
          chunks.push(part.value);
        }
      } finally {
        reader.releaseLock();
      }
      const data: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (!data || typeof data !== "object" || Array.isArray(data))
        throw Error();
      return data as Record<string, unknown>;
    } catch {
      throw new IyzicoRequestError();
    }
  }
}
