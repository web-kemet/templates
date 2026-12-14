import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import {
  AbstractPaymentProvider,
  PaymentSessionStatus,
  MedusaError,
} from "@medusajs/framework/utils";
import type {
  InitiatePaymentInput,
  InitiatePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  ProviderWebhookPayload,
  WebhookActionResult,
} from "@medusajs/framework/types";
import {
  MoyasarClient,
  MoyasarApiError,
} from "../../integrations/moyasar/client";
import { toMinorUnits } from "../../integrations/moyasar/currency";
import type { MoyasarPayment } from "../../integrations/moyasar/types";

type Options = {
  secretKey: string;
  publishableKey: string;
  bindingSecret: string;
  callbackUrl: string;
};
type Session = Record<string, unknown> & {
  version: 1;
  session_id: string;
  intent_id: string;
  payment_id: string;
  amount: number;
  currency: string;
  expires_at: string;
  client_secret: string;
  publishable_api_key: string;
  callback_url: string;
  binding: string;
};
function refuse(message: string): never {
  throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Moyasar: ${message}`);
}

/** Development adapter; deliberately unregistered. No webhook completion yet. */
export default class MoyasarProvider extends AbstractPaymentProvider<Options> {
  static identifier = "moyasar";
  protected readonly client: MoyasarClient;
  protected readonly options: Options;
  static validateOptions(options: Record<string, unknown>) {
    const mode =
      typeof options.secretKey === "string" &&
      /^sk_(test|live)_[A-Za-z0-9_-]+$/.exec(options.secretKey)?.[1];
    if (
      !mode ||
      typeof options.publishableKey !== "string" ||
      !new RegExp(`^pk_${mode}_[A-Za-z0-9_-]+$`).test(options.publishableKey)
    )
      refuse("matching test/live keys required");
    if (
      typeof options.bindingSecret !== "string" ||
      options.bindingSecret.length < 32 ||
      options.bindingSecret === options.secretKey
    )
      refuse("independent binding secret of at least 32 characters required");
    try {
      const url = new URL(String(options.callbackUrl));
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.hash ||
        url.search
      )
        refuse(
          "fixed HTTPS callback without query, credentials or fragment required",
        );
    } catch {
      refuse("invalid fixed callback URL");
    }
  }
  constructor(container: Record<string, unknown>, options: Options) {
    super(container, options);
    MoyasarProvider.validateOptions(options);
    this.options = options;
    this.client = new MoyasarClient({ secretKey: options.secretKey });
  }
  private sign(session: Omit<Session, "binding"> | Session): string {
    return createHmac("sha256", this.options.bindingSecret)
      .update(
        JSON.stringify([
          session.version,
          session.session_id,
          session.intent_id,
          session.payment_id,
          session.amount,
          session.currency,
          session.expires_at,
          session.client_secret,
          session.publishable_api_key,
          session.callback_url,
        ]),
      )
      .digest("hex");
  }
  private session(data: Record<string, unknown> | undefined): Session {
    if (
      !data ||
      data.version !== 1 ||
      typeof data.session_id !== "string" ||
      !data.session_id.startsWith("payses_") ||
      typeof data.binding !== "string" ||
      !/^[a-f0-9]{64}$/.test(data.binding) ||
      typeof data.intent_id !== "string" ||
      typeof data.payment_id !== "string" ||
      typeof data.amount !== "number" ||
      !Number.isSafeInteger(data.amount) ||
      data.amount <= 0 ||
      typeof data.currency !== "string" ||
      typeof data.expires_at !== "string" ||
      typeof data.client_secret !== "string" ||
      typeof data.publishable_api_key !== "string" ||
      typeof data.callback_url !== "string"
    )
      refuse("invalid payment session");
    const session = data as Session;
    if (
      !timingSafeEqual(
        Buffer.from(this.sign(session), "hex"),
        Buffer.from(session.binding, "hex"),
      )
    )
      refuse("payment session binding mismatch");
    if (
      session.publishable_api_key !== this.options.publishableKey ||
      session.callback_url !== this.options.callbackUrl
    )
      refuse("installation configuration changed; reconcile existing session");
    return session;
  }
  /** Whitelist only checkout fields; never persist raw provider responses or caller data. */
  private publicData(session: Session): Session {
    return {
      version: 1,
      session_id: session.session_id,
      intent_id: session.intent_id,
      payment_id: session.payment_id,
      amount: session.amount,
      currency: session.currency,
      expires_at: session.expires_at,
      client_secret: session.client_secret,
      publishable_api_key: session.publishable_api_key,
      callback_url: session.callback_url,
      binding: session.binding,
    };
  }
  private async payment(session: Session): Promise<MoyasarPayment | undefined> {
    let payment: MoyasarPayment;
    try {
      payment = await this.client.retrievePayment(session.payment_id);
    } catch (error) {
      if (error instanceof MoyasarApiError && error.isNotFound)
        return undefined;
      throw error;
    }
    if (
      payment.id !== session.payment_id ||
      payment.amount !== session.amount ||
      payment.currency !== session.currency
    )
      refuse(
        "provider payment does not match bound identity, amount and currency",
      );
    return payment;
  }
  async initiatePayment(
    input: InitiatePaymentInput,
  ): Promise<InitiatePaymentOutput> {
    // Medusa 2.23.2 injects this ID after spreading caller data when creating a session.
    const sessionId = input.data?.session_id;
    if (
      typeof sessionId !== "string" ||
      !/^payses_[A-Za-z0-9]+$/.test(sessionId)
    )
      refuse("Medusa-generated session ID required");
    const amount = toMinorUnits(input.amount, input.currency_code);
    const currency = input.currency_code.toUpperCase();
    // No shopper-supplied callback, amount override, provider ID or metadata accepted.
    const intent = await this.client.createPaymentIntent({
      amount,
      currency,
      callback_url: this.options.callbackUrl,
      description: "Store payment",
    });
    if (
      intent.amount !== amount ||
      intent.currency !== currency ||
      intent.status !== "created" ||
      Date.parse(intent.expires_at) <= Date.now()
    )
      refuse("intent does not match requested amount, currency or lifetime");
    const unsigned = {
      version: 1 as const,
      session_id: sessionId,
      intent_id: intent.id,
      payment_id: randomUUID(),
      amount,
      currency,
      expires_at: intent.expires_at,
      client_secret: intent.client_secret,
      publishable_api_key: this.options.publishableKey,
      callback_url: this.options.callbackUrl,
    };
    const session: Session = { ...unsigned, binding: this.sign(unsigned) };
    return {
      id: session.intent_id,
      status: PaymentSessionStatus.PENDING,
      data: session,
    };
  }
  async getPaymentStatus(
    input: GetPaymentStatusInput,
  ): Promise<GetPaymentStatusOutput> {
    const session = this.session(input.data);
    const payment = await this.payment(session);
    let status: GetPaymentStatusOutput["status"] = PaymentSessionStatus.ERROR;
    if (!payment)
      status =
        Date.parse(session.expires_at) > Date.now()
          ? PaymentSessionStatus.REQUIRES_MORE
          : PaymentSessionStatus.ERROR;
    else if (payment.status === "paid" || payment.status === "captured")
      status = PaymentSessionStatus.CAPTURED;
    else if (payment.status === "authorized")
      status = PaymentSessionStatus.AUTHORIZED;
    else if (payment.status === "voided")
      status = PaymentSessionStatus.CANCELED;
    else if (payment.status === "initiated" || payment.status === "pending")
      status = PaymentSessionStatus.REQUIRES_MORE;
    // Refunded/failed/unknown payments cannot authorize a fresh order.
    return { status, data: this.publicData(session) };
  }
  async authorizePayment(
    input: AuthorizePaymentInput,
  ): Promise<AuthorizePaymentOutput> {
    return this.getPaymentStatus(input);
  }
  async retrievePayment(
    input: RetrievePaymentInput,
  ): Promise<RetrievePaymentOutput> {
    const result = await this.getPaymentStatus(input);
    return { data: result.data };
  }
  async capturePayment(
    input: CapturePaymentInput,
  ): Promise<CapturePaymentOutput> {
    const session = this.session(input.data);
    const payment = await this.payment(session);
    if (!payment) refuse("payment not found");
    if (payment.status === "paid" || payment.status === "captured")
      return { data: this.publicData(session) };
    if (payment.status !== "authorized")
      refuse("only an authorized payment can be captured");
    // Never retry uncertain writes. A subsequent invocation first retrieves current state.
    await this.client.capturePayment(session.payment_id);
    const current = await this.payment(session);
    if (!current || !["paid", "captured"].includes(current.status))
      refuse("capture outcome requires reconciliation");
    return { data: this.publicData(session) };
  }
  private async close(session: Session): Promise<void> {
    const payment = await this.payment(session);
    if (payment) {
      if (payment.status === "authorized") {
        await this.client.voidPayment(session.payment_id);
        const current = await this.payment(session);
        if (current?.status !== "voided")
          refuse("void outcome requires reconciliation");
        return;
      }
      if (["paid", "captured", "refunded"].includes(payment.status))
        refuse("settled payment cannot be canceled or deleted");
      if (["initiated", "pending"].includes(payment.status))
        refuse("payment in progress; reconcile before changing session");
    }
    await this.client.cancelPaymentIntent(session.intent_id);
    const intent = await this.client.retrievePaymentIntent(session.intent_id);
    if (intent.status !== "canceled")
      refuse("intent cancellation requires reconciliation");
    const after = await this.payment(session);
    if (after && !["failed", "expired", "voided"].includes(after.status))
      refuse("payment changed during cancellation; reconcile before deleting");
  }
  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const session = this.session(input.data);
    await this.close(session);
    return { data: this.publicData(session) };
  }
  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return this.cancelPayment(input);
  }
  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const session = this.session(input.data);
    if (
      toMinorUnits(input.amount, input.currency_code) === session.amount &&
      input.currency_code.toUpperCase() === session.currency
    )
      return this.getPaymentStatus(input);
    // Fail closed instead of creating an untracked replacement intent inside update.
    refuse(
      "amount or currency changed; safely cancel the old session before initiating a new one",
    );
  }
  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const session = this.session(input.data);
    const amount = toMinorUnits(input.amount, session.currency);
    const payment = await this.payment(session);
    if (
      !payment ||
      !["paid", "captured"].includes(payment.status) ||
      !Number.isSafeInteger(payment.refunded) ||
      payment.refunded !== 0 ||
      amount > session.amount
    )
      refuse("refund requires an unrefunded settled payment and valid amount");
    // Provider supports one refund per payment. No automatic retry after an unknown outcome.
    await this.client.refundPayment(session.payment_id, amount);
    const current = await this.payment(session);
    if (!current || current.refunded !== amount)
      refuse("refund outcome requires reconciliation");
    return { data: this.publicData(session) };
  }
  async getWebhookActionAndData(
    _payload: ProviderWebhookPayload["payload"],
  ): Promise<WebhookActionResult> {
    // No unauthenticated or non-durable webhook may authorize/complete a cart.
    // Registration remains blocked until authenticated durable ingestion is built.
    return { action: "not_supported" };
  }
}
