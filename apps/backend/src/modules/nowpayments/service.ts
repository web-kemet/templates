import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { asValue } from "@medusajs/framework/awilix";
import {
  AbstractPaymentProvider,
  createMedusaContainer,
  MathBN,
  BigNumber,
  MedusaError,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import type {
  MedusaContainer,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  RefundPaymentInput,
  RefundPaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  ProviderWebhookPayload,
  WebhookActionResult,
} from "@medusajs/framework/types";
import type PaymentLedgerService from "../payment-ledger/service";
import { NowpaymentsClient } from "../../integrations/nowpayments/client";
import { nowpaymentsSettlement } from "../../integrations/nowpayments/settlement";
import {
  createOwnedNowpaymentsInvoice,
  nowpaymentsFiatPrecision,
} from "../../lib/nowpayments-invoices";

type Options = {
  apiKey: string;
  accountHash: string;
  bindingSecret: string;
  ipnCallbackUrl: string;
  successUrl: string;
  cancelUrl: string;
  payCurrency: string;
  fiatCurrencies: string[];
};
type SignedData = Record<string, unknown> & {
  attempt_id: string;
  session_id: string;
  account_hash: string;
  signature: string;
};
function reject(message: string): never {
  throw new MedusaError(
    MedusaError.Types.NOT_ALLOWED,
    `NOWPayments: ${message}`,
  );
}
function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

/** Unregistered lifecycle adapter. Live eligibility/activation is a separate release gate. */
export default class NowpaymentsProvider extends AbstractPaymentProvider<Options> {
  static identifier = "nowpayments";
  protected readonly client: NowpaymentsClient;
  private readonly scope: MedusaContainer;
  private readonly ledger: PaymentLedgerService;
  private readonly options: Options;
  static validateOptions(raw: Record<string, unknown>) {
    if (
      typeof raw.accountHash !== "string" ||
      !/^[a-f0-9]{64}$/.test(raw.accountHash) ||
      typeof raw.bindingSecret !== "string" ||
      raw.bindingSecret.length < 32 ||
      raw.bindingSecret === raw.apiKey
    )
      reject("independent account namespace and binding secret required");
    if (
      typeof raw.payCurrency !== "string" ||
      !/^[a-z0-9_]{1,40}$/.test(raw.payCurrency) ||
      !Array.isArray(raw.fiatCurrencies) ||
      !raw.fiatCurrencies.length ||
      raw.fiatCurrencies.some(
        (c) =>
          typeof c !== "string" ||
          !Object.prototype.hasOwnProperty.call(nowpaymentsFiatPrecision, c),
      )
    )
      reject(
        "explicit supported fiat currencies and exact asset/network ticker required",
      );
    // Constructor validates fixed HTTPS callback destinations/key format.
    new NowpaymentsClient(raw as Options);
  }
  constructor(container: Record<string, unknown>, options: Options) {
    super(container, options);
    NowpaymentsProvider.validateOptions(options);
    if (
      !container.paymentLedger ||
      !container.locking ||
      !process.env.REDIS_URL
    )
      reject(
        "payment module requires paymentLedger and shared Redis locking dependencies",
      );
    this.options = options;
    this.ledger = container.paymentLedger as PaymentLedgerService;
    this.scope = createMedusaContainer();
    this.scope.register({
      paymentLedger: asValue(container.paymentLedger),
      locking: asValue(container.locking),
    });
    this.client = new NowpaymentsClient(options);
  }
  private signature(
    data: Pick<SignedData, "attempt_id" | "session_id" | "account_hash">,
  ): string {
    return createHmac("sha256", this.options.bindingSecret)
      .update(
        JSON.stringify([data.attempt_id, data.session_id, data.account_hash]),
      )
      .digest("hex");
  }
  private async owned(data: Record<string, unknown> | undefined) {
    if (
      !data ||
      typeof data.attempt_id !== "string" ||
      !/^gat_[a-f0-9]{64}$/.test(data.attempt_id) ||
      typeof data.session_id !== "string" ||
      !/^payses_[A-Za-z0-9]+$/.test(data.session_id) ||
      data.account_hash !== this.options.accountHash ||
      typeof data.signature !== "string" ||
      !/^[a-f0-9]{64}$/.test(data.signature)
    )
      reject("invalid owned session references");
    const signed = data as SignedData;
    if (
      !timingSafeEqual(
        Buffer.from(signed.signature, "hex"),
        Buffer.from(this.signature(signed), "hex"),
      )
    )
      reject("session signature mismatch");
    const attempt = await this.ledger.retrieveGatewayAttempt(signed.attempt_id);
    if (
      attempt.provider !== "nowpayments" ||
      attempt.session_id !== signed.session_id ||
      attempt.account_hash !== this.options.accountHash ||
      attempt.pay_currency !== this.options.payCurrency ||
      !this.options.fiatCurrencies.includes(attempt.currency)
    )
      reject("recorded session ownership/configuration mismatch");
    return {
      signed: {
        attempt_id: signed.attempt_id,
        session_id: signed.session_id,
        account_hash: signed.account_hash,
        signature: signed.signature,
      } as SignedData,
      attempt,
    };
  }
  private minor(
    amount: InitiatePaymentInput["amount"],
    currency: string,
  ): string {
    if (!this.options.fiatCurrencies.includes(currency))
      reject("fiat currency is not configured for this provider");
    const digits = nowpaymentsFiatPrecision[currency];
    const minor = new BigNumber(MathBN.mult(amount, 10 ** digits)).numeric;
    if (!Number.isSafeInteger(minor) || minor <= 0)
      reject("amount is not a positive exact minor-unit integer");
    return String(minor);
  }
  async initiatePayment(
    input: InitiatePaymentInput,
  ): Promise<InitiatePaymentOutput> {
    // Installed Medusa 2.23.2 injects session_id and a trusted context key.
    const session = input.context?.idempotency_key;
    if (
      typeof session !== "string" ||
      !/^payses_[A-Za-z0-9]+$/.test(session) ||
      input.data?.session_id !== session
    )
      reject("Medusa-generated session context required");
    const currency = input.currency_code.toLowerCase();
    const amount = this.minor(input.amount, currency);
    const invoice = await createOwnedNowpaymentsInvoice(
      this.scope,
      {
        session_id: session,
        account_hash: this.options.accountHash,
        amount_minor: amount,
        currency,
        pay_currency: this.options.payCurrency,
        configuration_hash: digest([
          this.options.ipnCallbackUrl,
          this.options.successUrl,
          this.options.cancelUrl,
          this.options.payCurrency,
          this.options.fiatCurrencies,
          "exact-finished-v1",
        ]),
      },
      this.client,
    );
    const unsigned = {
      attempt_id: `gat_${digest(["nowpayments", session])}`,
      session_id: session,
      account_hash: this.options.accountHash,
    };
    const data: SignedData = {
      ...unsigned,
      signature: this.signature(unsigned),
    };
    return {
      id: invoice.id,
      status: PaymentSessionStatus.PENDING,
      data: { ...data, checkout_url: invoice.checkout_url },
    };
  }
  private async assess(
    data: Record<string, unknown> | undefined,
  ): Promise<GetPaymentStatusOutput> {
    const { signed, attempt } = await this.owned(data);
    if (attempt.state !== "ready" || !attempt.invoice_id)
      reject("invoice creation requires reconciliation");
    const bindings = await this.ledger.listGatewayPaymentBindings(
      { attempt_id: attempt.id },
      { take: 2 },
    );
    if (!bindings.length)
      return { status: PaymentSessionStatus.REQUIRES_MORE, data: signed };
    // No unapproved cross-payment aggregation or arbitrary first-payment choice.
    if (
      bindings.length !== 1 ||
      bindings[0].account_hash !== this.options.accountHash
    )
      reject("multiple or mismatched payments require review");
    const remote = await this.client.payment(bindings[0].payment_id);
    const minor = this.minor(remote.price_amount, remote.price_currency);
    if (
      remote.id !== bindings[0].payment_id ||
      remote.invoice_id !== attempt.invoice_id ||
      remote.reference !== attempt.reference ||
      minor !== attempt.amount_minor ||
      remote.price_currency !== attempt.currency ||
      remote.pay_currency !== attempt.pay_currency
    )
      reject("fresh provider payment does not match recorded checkout");
    const decision = nowpaymentsSettlement(
      remote.status,
      remote.pay_amount,
      remote.actually_paid,
    );
    const status =
      decision.decision === "candidate"
        ? PaymentSessionStatus.CAPTURED
        : decision.decision === "pending"
          ? PaymentSessionStatus.REQUIRES_MORE
          : remote.status === "expired"
            ? PaymentSessionStatus.CANCELED
            : PaymentSessionStatus.ERROR;
    return { status, data: signed };
  }
  async authorizePayment(
    input: AuthorizePaymentInput,
  ): Promise<AuthorizePaymentOutput> {
    const { attempt } = await this.owned(input.data);
    // Critical cross-cart replay guard: trust framework context, not copied signed data.
    if (input.context?.idempotency_key !== attempt.session_id)
      reject("authorization context does not own this checkout session");
    return this.assess(input.data);
  }
  async getPaymentStatus(
    input: GetPaymentStatusInput,
  ): Promise<GetPaymentStatusOutput> {
    return this.assess(input.data);
  }
  async retrievePayment(
    input: RetrievePaymentInput,
  ): Promise<RetrievePaymentOutput> {
    const result = await this.assess(input.data);
    return { data: result.data };
  }
  async capturePayment(
    input: CapturePaymentInput,
  ): Promise<CapturePaymentOutput> {
    // Crypto provider settles externally: never send another debit/capture request.
    const result = await this.assess(input.data);
    if (result.status !== PaymentSessionStatus.CAPTURED)
      reject("fresh provider settlement is not eligible for capture recording");
    return { data: result.data };
  }
  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const { attempt } = await this.owned(input.data);
    if (
      this.minor(input.amount, input.currency_code.toLowerCase()) !==
        attempt.amount_minor ||
      input.currency_code.toLowerCase() !== attempt.currency
    )
      reject(
        "amount changed; existing provider invoice requires reconciliation before a new session",
      );
    return this.assess(input.data);
  }
  async cancelPayment(
    _input: CancelPaymentInput,
  ): Promise<CancelPaymentOutput> {
    reject(
      "automatic invoice cancellation is unsupported; reconcile expiry/provider state before switching payment sessions",
    );
  }
  async deletePayment(
    _input: DeletePaymentInput,
  ): Promise<DeletePaymentOutput> {
    reject("cannot discard a payable external invoice; reconcile it first");
  }
  async refundPayment(
    _input: RefundPaymentInput,
  ): Promise<RefundPaymentOutput> {
    reject(
      "automatic crypto refunds are unsupported; use the approved provider/manual refund procedure and reconcile accounting",
    );
  }
  async getWebhookActionAndData(
    _input: ProviderWebhookPayload["payload"],
  ): Promise<WebhookActionResult> {
    // IPN must use the authenticated durable inbox, never the native unsigned hook.
    return { action: "not_supported" };
  }
}
