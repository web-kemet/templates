import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { asValue } from "@medusajs/framework/awilix";
import {
  AbstractPaymentProvider,
  BigNumber,
  createMedusaContainer,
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
import { checkoutFiatMinorUnits } from "../../lib/checkout-persistence/fiat-amount";
import type {
  FreshNowpaymentsSettlement,
  AdmissionSettlementResult,
} from "../../lib/checkout-persistence/settlement-evidence";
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

/** Shared lifecycle adapter. Production eligibility/activation remains a separate release gate. */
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
  private configurationHash() {
    return digest([
      this.options.ipnCallbackUrl,
      this.options.successUrl,
      this.options.cancelUrl,
      this.options.payCurrency,
      this.options.fiatCurrencies,
      "exact-finished-v1",
    ]);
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
    const sessionKey = digest(["nowpayments", signed.session_id]);
    if (
      attempt.deleted_at ||
      attempt.id !== signed.attempt_id ||
      attempt.id !== `gat_${sessionKey}` ||
      attempt.session_key !== sessionKey ||
      attempt.reference !== `np_${sessionKey}` ||
      !/^[1-9][0-9]*$/.test(attempt.amount_minor) ||
      !Number.isSafeInteger(Number(attempt.amount_minor)) ||
      attempt.request_hash !==
        digest([
          attempt.account_hash,
          attempt.session_id,
          attempt.amount_minor,
          attempt.currency,
          attempt.pay_currency,
          this.configurationHash(),
        ]) ||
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
    let exact: unknown = amount;
    if (amount !== null && typeof amount === "object") {
      try {
        const frameworkAmount = new BigNumber(amount);
        exact =
          frameworkAmount.bigNumber?.toString() ?? frameworkAmount.raw?.value;
      } catch {
        reject("amount is not a positive exact minor-unit integer");
      }
    }
    const minor = checkoutFiatMinorUnits(exact, currency);
    if (minor === null || minor === "0")
      reject("amount is not a positive exact minor-unit integer");
    return minor;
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
        configuration_hash: this.configurationHash(),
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
  private async assessment(
    data: Record<string, unknown> | undefined,
    expected?: {
      session: string;
      amountMinor: string;
      currency: string;
      quoteHash: string;
    },
    sessionContext?: string,
  ): Promise<
    GetPaymentStatusOutput & { settlement: FreshNowpaymentsSettlement | null }
  > {
    const initial = await this.owned(data);
    const signed = initial.signed,
      attempt = { ...initial.attempt };
    if (sessionContext !== undefined && sessionContext !== attempt.session_id)
      reject("authorization context does not own this checkout session");
    if (
      expected &&
      (expected.session !== attempt.session_id ||
        expected.amountMinor !== attempt.amount_minor ||
        expected.currency !== attempt.currency)
    )
      reject("admission obligation does not match recorded checkout");
    if (attempt.state !== "ready" || !attempt.invoice_id)
      reject("invoice creation requires reconciliation");
    const bindings = await this.ledger.listGatewayPaymentBindings(
      { attempt_id: attempt.id },
      { take: 2 },
    );
    if (!bindings.length)
      return {
        status: PaymentSessionStatus.REQUIRES_MORE,
        data: signed,
        settlement: null,
      };
    // No unapproved cross-payment aggregation or arbitrary first-payment choice.
    if (
      bindings.length !== 1 ||
      bindings[0].account_hash !== this.options.accountHash
    )
      reject("multiple or mismatched payments require review");
    const binding = { ...bindings[0] };
    const paymentKey = digest([
      "nowpayments",
      this.options.accountHash,
      binding.payment_id,
    ]);
    if (
      binding.deleted_at ||
      binding.attempt_id !== attempt.id ||
      binding.payment_key !== paymentKey ||
      binding.id !== `gpb_${paymentKey}`
    )
      reject("recorded payment binding identity mismatch");
    const readStartedAt = Date.now();
    const remote = await this.client.payment(binding.payment_id);
    // A slow provider read is not permission to consume evidence after local identity
    // or reconciliation state changed. These reads narrow the race, not replace DB locks.
    const current = await this.owned(data);
    const identity = (a: typeof attempt) => [
      a.id,
      a.session_id,
      a.account_hash,
      a.request_hash,
      a.reference,
      a.amount_minor,
      a.currency,
      a.pay_currency,
      a.state,
      a.invoice_id,
    ];
    if (digest(identity(current.attempt)) !== digest(identity(attempt)))
      reject("checkout identity changed during provider read");
    const currentBindings = await this.ledger.listGatewayPaymentBindings(
      { attempt_id: attempt.id },
      { take: 2 },
    );
    const bindingIdentity = (b: typeof binding) => [
      b.id,
      b.attempt_id,
      b.account_hash,
      b.payment_id,
      b.payment_key,
      b.deleted_at ?? null,
    ];
    if (
      currentBindings.length !== 1 ||
      digest(bindingIdentity(currentBindings[0])) !==
        digest(bindingIdentity(binding))
    )
      reject("payment binding changed during provider read");
    const verifiedAt = Date.now();
    if (verifiedAt < readStartedAt || verifiedAt - readStartedAt > 30000)
      reject("provider read freshness window exceeded");
    const minor = this.minor(remote.price_amount, remote.price_currency);
    if (
      remote.id !== binding.payment_id ||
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
    if (
      status === PaymentSessionStatus.CAPTURED &&
      (decision.quoted_amount === null || decision.paid_amount === null)
    )
      reject("settled payment lacks exact amount evidence");
    const settlement: FreshNowpaymentsSettlement | null =
      expected && status === PaymentSessionStatus.CAPTURED
        ? Object.freeze({
            schema: "nowpayments-settlement-read-v1",
            policy: "exact-finished-v1",
            quote_hash: expected.quoteHash,
            account_hash: attempt.account_hash,
            attempt_id: attempt.id,
            request_hash: attempt.request_hash,
            session_id: attempt.session_id,
            invoice_id: attempt.invoice_id,
            payment_id: remote.id,
            reference: attempt.reference,
            currency: attempt.currency,
            amount_minor: attempt.amount_minor,
            pay_currency: attempt.pay_currency,
            pay_amount: decision.quoted_amount!,
            actually_paid: decision.paid_amount!,
            read_started_at: readStartedAt,
            verified_at: verifiedAt,
          })
        : null;
    return { status, data: signed, settlement };
  }
  private async assess(
    data: Record<string, unknown> | undefined,
  ): Promise<GetPaymentStatusOutput> {
    const { status, data: ownedData } = await this.assessment(data);
    return { status, data: ownedData };
  }
  /** Internal coordinator groundwork; no route calls this and it cannot dispatch an order. */
  async verifySettlementForAdmission(input: {
    data: Record<string, unknown>;
    session_id: string;
    amount: unknown;
    currency_code: string;
    quote_hash: string;
  }): Promise<AdmissionSettlementResult> {
    if (
      !/^payses_[A-Za-z0-9]+$/.test(input.session_id) ||
      !/^[a-f0-9]{64}$/.test(input.quote_hash)
    )
      reject("invalid admission evidence context");
    const minor = checkoutFiatMinorUnits(input.amount, input.currency_code);
    if (minor === null || minor === "0")
      reject("invalid admission fiat obligation");
    const result = await this.assessment(input.data, {
      session: input.session_id,
      amountMinor: minor,
      currency: input.currency_code,
      quoteHash: input.quote_hash,
    });
    if (result.settlement)
      return { status: "verified", evidence: result.settlement };
    return {
      status:
        result.status === PaymentSessionStatus.REQUIRES_MORE
          ? "pending"
          : "review",
      evidence: null,
    };
  }
  async authorizePayment(
    input: AuthorizePaymentInput,
  ): Promise<AuthorizePaymentOutput> {
    // Critical cross-cart replay guard: trust framework context, not copied signed data.
    const session = input.context?.idempotency_key;
    if (typeof session !== "string" || !/^payses_[A-Za-z0-9]+$/.test(session))
      reject("authorization context does not own this checkout session");
    const { status, data } = await this.assessment(
      input.data,
      undefined,
      session,
    );
    return { status, data };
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
