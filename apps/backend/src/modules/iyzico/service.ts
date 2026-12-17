import { isIP } from "node:net";
import type PaymentLedgerService from "../payment-ledger/service";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import {
  AbstractPaymentProvider,
  BigNumber,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import type {
  BigNumberInput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  RefundPaymentInput,
  RefundPaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  ProviderWebhookPayload,
  WebhookActionResult,
} from "@medusajs/framework/types";
import {
  IyzicoClient,
  iyzicoMinorUnits,
  type IyzicoCheckoutInput,
} from "../../integrations/iyzico/client";
function nativeMinor(value: BigNumberInput) {
  const exact = new BigNumber(value)
    .toString()
    .replace(/(\.[0-9]*?)0+$/, "$1")
    .replace(/\.$/, "");
  return iyzicoMinorUnits(exact);
}
type Options = {
  apiKey: string;
  secretKey: string;
  environment: "test";
  callbackUrl: string;
  bindingSecret: string;
  refundIp?: string;
};
type Binding = {
  session_id: string;
  stage: "awaiting_details" | "ready";
  token: string;
  reference: string;
  basket_id: string;
  amount_minor: string;
  currency: string;
  checkout_url: string;
  binding: string;
};
/** Checkout Form is an auto-captured payment, never an authorization-only intent.
 * Explicit sandbox registration only; live activation and saved merchant drafts are unsupported.
 */
export default class IyzicoProvider extends AbstractPaymentProvider<Options> {
  static identifier = "iyzico";
  protected readonly client_: IyzicoClient;
  private readonly options_: Options;
  private readonly ledger_: PaymentLedgerService;
  static validateOptions(options: Record<string, unknown>) {
    if (
      options.environment !== "test" ||
      typeof options.bindingSecret !== "string" ||
      options.bindingSecret.length < 32 ||
      options.bindingSecret === options.secretKey ||
      options.bindingSecret === options.apiKey
    )
      throw Error("Independent iyzico test binding secret required");
    if (
      options.refundIp !== undefined &&
      (typeof options.refundIp !== "string" || !isIP(options.refundIp))
    )
      throw Error("Trusted iyzico refund request IP required");
    new IyzicoClient(options as Options);
  }
  constructor(container: Record<string, unknown>, options: Options) {
    super(container, options);
    IyzicoProvider.validateOptions(options);
    if (!container.paymentLedger)
      throw Error("iyzico requires durable paymentLedger reservations");
    this.ledger_ = container.paymentLedger as PaymentLedgerService;
    this.options_ = options;
    this.client_ = new IyzicoClient(options);
  }
  private signature(data: Omit<Binding, "binding">) {
    return createHmac("sha256", this.options_.bindingSecret)
      .update(
        JSON.stringify([
          data.session_id,
          data.stage,
          data.token,
          data.reference,
          data.basket_id,
          data.amount_minor,
          data.currency,
          data.checkout_url,
          this.options_.callbackUrl,
          this.options_.apiKey,
        ]),
      )
      .digest("hex");
  }
  private checked(raw: unknown): Binding {
    const d = raw as Binding;
    if (
      !d ||
      typeof d.session_id !== "string" ||
      !/^payses_[A-Za-z0-9]+$/.test(d.session_id) ||
      d.reference !== d.session_id ||
      !["awaiting_details", "ready"].includes(d.stage) ||
      typeof d.token !== "string" ||
      typeof d.basket_id !== "string" ||
      typeof d.amount_minor !== "string" ||
      typeof d.currency !== "string" ||
      typeof d.checkout_url !== "string" ||
      typeof d.binding !== "string" ||
      !/^[a-f0-9]{64}$/.test(d.binding) ||
      !timingSafeEqual(
        Buffer.from(d.binding, "hex"),
        Buffer.from(this.signature(d), "hex"),
      )
    )
      throw Error("iyzico session binding mismatch");
    // Return an allowlisted projection; never preserve customer/card payload fields.
    return {
      session_id: d.session_id,
      stage: d.stage,
      token: d.token,
      reference: d.reference,
      basket_id: d.basket_id,
      amount_minor: d.amount_minor,
      currency: d.currency,
      checkout_url: d.checkout_url,
      binding: d.binding,
    };
  }
  async initiatePayment(
    input: InitiatePaymentInput,
  ): Promise<InitiatePaymentOutput> {
    const sessionId = input.data?.session_id;
    if (
      typeof sessionId !== "string" ||
      !/^payses_[A-Za-z0-9]+$/.test(sessionId)
    )
      throw Error("Native iyzico session ID required");
    const data = {
      session_id: sessionId,
      stage: "awaiting_details" as const,
      token: "",
      reference: sessionId,
      basket_id: "",
      amount_minor: nativeMinor(input.amount).toString(),
      currency: input.currency_code.toUpperCase(),
      checkout_url: "",
    };
    if (!["TRY", "USD", "EUR", "GBP"].includes(data.currency))
      throw Error("Unsupported iyzico currency");
    // Allocate the native session first, without an external write. The trusted
    // server then signs actual cart details against the allocated session ID.
    return { id: sessionId, data: { ...data, binding: this.signature(data) } };
  }
  private async initialize(
    data: Binding,
    input: UpdatePaymentInput,
  ): Promise<Binding> {
    const projection = input.data?.iyzico_checkout as
      | IyzicoCheckoutInput
      | undefined;
    if (
      !projection ||
      projection.reference !== data.session_id ||
      iyzicoMinorUnits(projection.amount).toString() !== data.amount_minor ||
      projection.currency !== data.currency
    )
      throw Error("Trusted iyzico cart projection required");
    const supplied = input.data?.iyzico_projection_signature;
    const expected = createHmac("sha256", this.options_.bindingSecret)
      .update("iyzico-cart-projection-v1\n" + JSON.stringify(projection))
      .digest();
    if (
      typeof supplied !== "string" ||
      !/^[a-f0-9]{64}$/.test(supplied) ||
      !timingSafeEqual(expected, Buffer.from(supplied, "hex"))
    )
      throw Error("Trusted iyzico cart projection signature required");
    const id =
      "iyzat_" + createHash("sha256").update(data.session_id).digest("hex");
    // Hash the authenticated request without storing buyer identity/IP in the ledger.
    const requestHash = createHmac("sha256", this.options_.bindingSecret)
      .update(
        JSON.stringify([
          projection,
          this.options_.apiKey,
          this.options_.callbackUrl,
        ]),
      )
      .digest("hex");
    try {
      await this.ledger_.createIyzicoCheckoutAttempts({
        id,
        session_id: data.session_id,
        request_hash: requestHash,
        state: "creating",
      });
    } catch {
      const attempt = await this.ledger_.retrieveIyzicoCheckoutAttempt(id);
      if (
        attempt.deleted_at ||
        attempt.session_id !== data.session_id ||
        attempt.request_hash !== requestHash ||
        attempt.state !== "ready" ||
        !attempt.session_data
      )
        throw Error(
          "iyzico initialization requires reconciliation; do not retry the provider write",
        );
      const ready = this.checked(attempt.session_data);
      if (
        ready.stage !== "ready" ||
        ready.session_id !== data.session_id ||
        ready.amount_minor !== data.amount_minor ||
        ready.currency !== data.currency
      )
        throw Error("iyzico attempt binding mismatch");
      return ready;
    }
    // A crash/timeout leaves 'creating' durable. No second provider write is allowed.
    const result = await this.client_.initialize(projection);
    const bound = {
      session_id: data.session_id,
      stage: "ready" as const,
      ...result,
    };
    const ready = { ...bound, binding: this.signature(bound) };
    await this.ledger_.updateIyzicoCheckoutAttempts({
      id,
      state: "ready",
      session_data: ready,
    });
    return ready;
  }
  private async state(data: unknown) {
    const bound = this.checked(data);
    if (bound.stage === "awaiting_details")
      return { data: bound, status: PaymentSessionStatus.PENDING };
    const remote = await this.client_.retrieve(bound);
    return {
      data: bound,
      status: remote.settled
        ? PaymentSessionStatus.CAPTURED
        : remote.status === "FAILURE" || remote.fraud_status === -1
          ? PaymentSessionStatus.ERROR
          : PaymentSessionStatus.PENDING,
    };
  }
  async authorizePayment(
    input: AuthorizePaymentInput,
  ): Promise<AuthorizePaymentOutput> {
    return this.state(input.data);
  }
  async getPaymentStatus(
    input: GetPaymentStatusInput,
  ): Promise<GetPaymentStatusOutput> {
    const result = await this.state(input.data);
    return { status: result.status };
  }
  async retrievePayment(
    input: RetrievePaymentInput,
  ): Promise<RetrievePaymentOutput> {
    const result = await this.state(input.data);
    return { data: result.data };
  }
  async capturePayment(
    input: CapturePaymentInput,
  ): Promise<CapturePaymentOutput> {
    const result = await this.state(input.data);
    if (result.status !== PaymentSessionStatus.CAPTURED)
      throw Error("iyzico payment is not captured");
    return { data: result.data };
  }
  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const data = this.checked(input.data);
    if (
      nativeMinor(input.amount).toString() !== data.amount_minor ||
      input.currency_code.toUpperCase() !== data.currency
    )
      throw Error(
        "iyzico amount changes require reconciliation before replacement",
      );
    return {
      data: data.stage === "ready" ? data : await this.initialize(data, input),
    };
  }
  async cancelPayment(
    _input: CancelPaymentInput,
  ): Promise<CancelPaymentOutput> {
    throw Error(
      "iyzico cancellation is unavailable; reconcile the hosted payment before replacing checkout",
    );
  }
  async deletePayment(
    _input: DeletePaymentInput,
  ): Promise<DeletePaymentOutput> {
    throw Error(
      "iyzico hosted form may still be payable; provider reconciliation required",
    );
  }
  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const bound = this.checked(input.data);
    if (bound.stage !== "ready")
      throw Error("iyzico payment has not been initialized");
    if (!this.options_.refundIp)
      throw Error(
        "iyzico refunds require a configured trusted server refund-request IP; no refund was submitted",
      );
    const minor = nativeMinor(input.amount);
    if (minor > BigInt(bound.amount_minor))
      throw Error("iyzico refund exceeds the bound payment");
    const key = input.context?.idempotency_key;
    if (typeof key !== "string" || !/^[A-Za-z0-9_-]{1,160}$/.test(key))
      throw Error("Native iyzico refund idempotency key required");
    const id =
      "iyzrf_" + createHash("sha256").update(bound.session_id).digest("hex");
    const reference = id;
    const requestHash = createHmac("sha256", this.options_.bindingSecret)
      .update(
        JSON.stringify([
          "refund-v2",
          bound.session_id,
          bound.token,
          bound.currency,
          minor.toString(),
          key,
          this.options_.apiKey,
          this.options_.refundIp,
        ]),
      )
      .digest("hex");
    const replay = (attempt: {
      session_id: string;
      request_hash: string;
      state: string;
      deleted_at?: Date | null;
      receipt?: Record<string, unknown> | null;
    }) => {
      if (
        attempt.deleted_at ||
        attempt.session_id !== bound.session_id ||
        attempt.request_hash !== requestHash ||
        attempt.state !== "ready" ||
        !attempt.receipt ||
        attempt.receipt.reference !== reference ||
        attempt.receipt.amount_minor !== minor.toString() ||
        attempt.receipt.currency !== bound.currency
      )
        throw Error(
          "iyzico refund requires reconciliation; only the same completed refund request can replay",
        );
      return { data: bound };
    };
    const existing = await this.ledger_.listIyzicoRefundAttempts(
      { id },
      { take: 1 },
    );
    if (existing.length) return replay(existing[0]);
    const remote = await this.client_.retrieve(bound);
    if (!remote.settled)
      throw Error("iyzico refund requires verified captured settlement");
    const paymentKey = createHmac("sha256", this.options_.bindingSecret)
      .update(JSON.stringify([this.options_.apiKey, remote.payment_id]))
      .digest("hex");
    try {
      await this.ledger_.createIyzicoRefundAttempts({
        id,
        session_id: bound.session_id,
        payment_key: paymentKey,
        request_hash: requestHash,
        state: "creating",
      });
    } catch {
      const reserved = await this.ledger_.listIyzicoRefundAttempts(
        { id },
        { take: 1 },
      );
      if (!reserved.length)
        throw Error(
          "iyzico payment refund is reserved elsewhere; reconciliation required",
        );
      return replay(reserved[0]);
    }
    const amount = `${minor / 100n}.${String(minor % 100n).padStart(2, "0")}`;
    const receipt = await this.client_.refund({
      reference,
      payment_id: remote.payment_id,
      amount,
      currency: bound.currency,
      ip: this.options_.refundIp,
    });
    await this.ledger_.updateIyzicoRefundAttempts({
      id,
      state: "ready",
      receipt,
    });
    return { data: bound };
  }
  async getWebhookActionAndData(
    _payload: ProviderWebhookPayload["payload"],
  ): Promise<WebhookActionResult> {
    return { action: PaymentActions.NOT_SUPPORTED };
  }
}
