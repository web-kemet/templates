// Adapted from official Moyasar Medusa provider at 738e37710c964f262fc3bf8f3c11bf61cf0378c6.
// MIT; see LICENSE and README.md for the bounded local security changes.
import {
  createHash,
  createHmac,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  BigNumberInput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  Logger,
  PaymentProviderContext,
  PaymentSessionStatus as PaymentSessionStatusValue,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types";
import {
  AbstractPaymentProvider,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import {
  MoyasarApiError,
  MoyasarClient,
} from "../../integrations/moyasar/client";
import {
  fromMinorUnits,
  toMinorUnits,
} from "../../integrations/moyasar/currency";
import type {
  MoyasarOptions,
  MoyasarPayment,
  MoyasarPaymentMethod,
  MoyasarPaymentStatus,
  MoyasarSessionData,
  MoyasarWebhookEvent,
} from "./types";

type InjectedDependencies = {
  logger?: Logger;
};

const DEFAULT_METHODS: MoyasarPaymentMethod[] = [
  "creditcard",
  "applepay",
  "stcpay",
];
const SUPPORTED_METHODS = new Set<MoyasarPaymentMethod>([
  "creditcard",
  "applepay",
  "samsungpay",
  "stcpay",
]);
const INTENT_REFRESH_MARGIN_MS = 5 * 60 * 1000;
const SESSION_ID_METADATA_KEY = "medusa_session_id";
const SUCCESSFUL_STATUSES = new Set<MoyasarPaymentStatus>([
  "paid",
  "authorized",
  "captured",
  "refunded",
]);
const PAID_STATUSES = new Set<MoyasarPaymentStatus>([
  "paid",
  "authorized",
  "captured",
]);

export class MoyasarProviderService extends AbstractPaymentProvider<MoyasarOptions> {
  static override identifier = "moyasar";

  protected readonly options_: MoyasarOptions;
  protected readonly client_: MoyasarClient;
  protected readonly logger_: Logger | undefined;

  static override validateOptions(options: Record<string, unknown>): void {
    if (
      typeof options.bindingSecret !== "string" ||
      options.bindingSecret.length < 32 ||
      options.bindingSecret === options.secretKey ||
      typeof options.webhookSecret !== "string" ||
      options.webhookSecret.length < 16 ||
      options.webhookSecret === options.bindingSecret ||
      options.webhookSecret === options.secretKey
    )
      throw new MedusaError(
        MedusaError.Types.INVALID_ARGUMENT,
        "Moyasar requires independent binding and webhook secrets",
      );
    try {
      const url = new URL(String(options.callbackUrl));
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.hash ||
        url.search
      )
        throw Error();
    } catch {
      throw new MedusaError(
        MedusaError.Types.INVALID_ARGUMENT,
        "Fixed HTTPS Moyasar callback required",
      );
    }
    const { secretKey, publishableKey, methods, callbackUrl } =
      options as Partial<MoyasarOptions>;

    if (typeof secretKey !== "string" || !/^sk_(test|live)_/.test(secretKey)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_ARGUMENT,
        "Moyasar: `secretKey` is required and must start with `sk_test_` or `sk_live_`.",
      );
    }

    if (
      typeof publishableKey !== "string" ||
      !/^pk_(test|live)_/.test(publishableKey)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_ARGUMENT,
        "Moyasar: `publishableKey` is required and must start with `pk_test_` or `pk_live_`.",
      );
    }

    if (keyMode(secretKey) !== keyMode(publishableKey)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_ARGUMENT,
        "Moyasar: `secretKey` and `publishableKey` must both be test keys or both be live keys.",
      );
    }

    if (methods !== undefined) {
      const invalid = methods.filter(
        (method) => !SUPPORTED_METHODS.has(method),
      );
      if (!methods.length || invalid.length) {
        throw new MedusaError(
          MedusaError.Types.INVALID_ARGUMENT,
          `Moyasar: \`methods\` must be a non-empty subset of ${[...SUPPORTED_METHODS].join(", ")}.`,
        );
      }
    }

    if (callbackUrl !== undefined && !isHttpUrl(callbackUrl)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_ARGUMENT,
        "Moyasar: `callbackUrl` must be an absolute http(s) URL.",
      );
    }
  }

  constructor(container: InjectedDependencies, options: MoyasarOptions) {
    super(container as Record<string, unknown>, options);

    MoyasarProviderService.validateOptions(
      options as unknown as Record<string, unknown>,
    );
    this.options_ = options;
    this.logger_ = container.logger;
    this.client_ = new MoyasarClient({
      secretKey: options.secretKey,
      ...(options.timeoutMs !== undefined && { timeoutMs: options.timeoutMs }),
      ...(options.maxNetworkRetries !== undefined && {
        maxNetworkRetries: options.maxNetworkRetries,
      }),
    });

    if (!options.webhookSecret) {
      this.logger_?.warn(
        "Moyasar: `webhookSecret` is not set, so webhooks are ignored. Payments still complete when the shopper returns to the store, but orders are not created if they close the tab after paying.",
      );
    }
  }

  async initiatePayment({
    amount,
    currency_code,
    data,
    context,
  }: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const session = await this.createSession(
      amount,
      currency_code,
      data,
      context,
    );

    return {
      id: session.intent_id,
      status: PaymentSessionStatus.PENDING,
      data: session,
    };
  }

  async updatePayment({
    amount,
    currency_code,
    data,
  }: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const session = this.sessionData(data);
    if (
      session.amount !== toMinorUnits(amount, currency_code) ||
      session.currency !== currency_code.toUpperCase()
    )
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Existing Moyasar session requires reconciliation before changing amounts",
      );
    return this.getPaymentStatus({ data: session });
  }

  async authorizePayment(
    input: AuthorizePaymentInput,
  ): Promise<AuthorizePaymentOutput> {
    return this.getPaymentStatus(input);
  }

  async getPaymentStatus({
    data,
  }: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const session = this.sessionData(data);
    const payment = await this.findPayment(session.payment_id);

    if (!payment) {
      return {
        status: isExpiring(session.expires_at, 0)
          ? PaymentSessionStatus.ERROR
          : PaymentSessionStatus.REQUIRES_MORE,
        data: session,
      };
    }

    return {
      status: this.statusFor(payment, session),
      data: { ...session, status: payment.status },
    };
  }

  async capturePayment({
    data,
  }: CapturePaymentInput): Promise<CapturePaymentOutput> {
    const session = this.sessionData(data),
      payment = await this.requirePayment(session.payment_id);
    this.requireMatch(payment, session);
    if (["paid", "captured"].includes(payment.status))
      return { data: { ...session, status: payment.status } };
    if (payment.status !== "authorized")
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Moyasar payment is not authorized",
      );
    await this.client_.capturePayment(payment.id);
    const current = await this.requirePayment(payment.id);
    this.requireMatch(current, session);
    if (!["paid", "captured"].includes(current.status))
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Moyasar capture requires review",
      );
    return { data: { ...session, status: current.status } };
  }

  async cancelPayment({
    data,
  }: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const session = this.sessionData(data),
      payment = await this.findPayment(session.payment_id);
    if (!payment) return this.deletePayment({ data: session });
    this.requireMatch(payment, session);
    if (payment.status === "voided") return { data: session };
    if (payment.status !== "authorized")
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Moyasar cancellation requires review",
      );
    await this.client_.voidPayment(payment.id);
    const current = await this.requirePayment(payment.id);
    this.requireMatch(current, session);
    if (current.status !== "voided")
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Moyasar void requires review",
      );
    return { data: session };
  }

  async deletePayment({
    data,
  }: DeletePaymentInput): Promise<DeletePaymentOutput> {
    const session = this.sessionData(data),
      payment = await this.findPayment(session.payment_id);
    if (payment) {
      this.requireMatch(payment, session);
      if (!["failed", "voided", "expired"].includes(payment.status))
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "Moyasar session may still be payable; reconcile before replacement",
        );
    }
    const canceled = await this.client_.cancelPaymentIntent(session.intent_id);
    if (canceled.id !== session.intent_id || canceled.status !== "canceled")
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Moyasar intent cancellation not confirmed",
      );
    const raced = await this.findPayment(session.payment_id);
    if (raced && !["failed", "voided", "expired"].includes(raced.status))
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Moyasar cancellation raced with payment; review required",
      );
    return { data: session };
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const result = await this.refundPaymentWithReceipt(input);
    return { data: result.data };
  }
  async refundPaymentWithReceipt(input: RefundPaymentInput) {
    return this.refundSequencedPaymentWithReceipt(input, 0);
  }
  /** Internal original-payment wrapper: prior must come from accounted durable command receipts. */
  async refundSequencedPaymentWithReceipt(
    { amount, data }: RefundPaymentInput,
    priorMinor: number,
  ) {
    if (!Number.isSafeInteger(priorMinor) || priorMinor < 0)
      throw Error("Exact prior Moyasar refunds required");
    const session = this.sessionData(data),
      payment = await this.requirePayment(session.payment_id);
    this.requireMatch(payment, session);
    const minor = toMinorUnits(amount, session.currency);
    if (
      !["paid", "captured", ...(priorMinor > 0 ? ["refunded"] : [])].includes(
        payment.status,
      ) ||
      payment.refunded !== priorMinor ||
      !Number.isSafeInteger(priorMinor + minor) ||
      priorMinor + minor > payment.amount
    )
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Moyasar refund requires review; one refund per payment",
      );
    const refunded = await this.client_.refundPayment(payment.id, minor);
    this.requireMatch(refunded, session);
    if (refunded.refunded !== priorMinor + minor)
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Moyasar refund not confirmed; do not retry blindly",
      );
    return {
      data: session,
      receipt: {
        payment_id: refunded.id,
        amount_minor: String(minor),
        prior_amount_minor: String(priorMinor),
        cumulative_refunded_minor: String(refunded.refunded),
        currency: refunded.currency.toLowerCase(),
        captured_minor: String(refunded.amount),
      },
    };
  }

  async retrievePayment({
    data,
  }: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const session = this.sessionData(data);
    const payment = await this.requirePayment(session.payment_id);
    return { data: { ...session, status: payment.status } };
  }

  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"],
  ): Promise<WebhookActionResult> {
    const event = parseWebhook(payload);
    if (!event) {
      return { action: PaymentActions.NOT_SUPPORTED };
    }

    if (!this.isAuthentic(event)) {
      this.logger_?.warn(
        `Moyasar: ignored webhook ${event.id ?? "without id"} because its secret token does not match \`webhookSecret\`.`,
      );
      return { action: PaymentActions.NOT_SUPPORTED };
    }

    if (event.type === "webhook_verification") {
      const code = (event.data as unknown as { verification_code?: string })
        ?.verification_code;
      if (typeof code === "string" && /^[A-Za-z0-9]{1,64}$/.test(code))
        this.logger_?.info(
          `Moyasar: webhook verification code is ${code}. Enter it in the Moyasar dashboard to activate this webhook.`,
        );
      return { action: PaymentActions.NOT_SUPPORTED };
    }

    if (event.live !== (keyMode(this.options_.secretKey) === "live")) {
      return { action: PaymentActions.NOT_SUPPORTED };
    }

    if (!Object.prototype.hasOwnProperty.call(WEBHOOK_ACTIONS, event.type))
      return { action: PaymentActions.NOT_SUPPORTED };
    const advertised = event.data;
    if (!advertised?.id) return { action: PaymentActions.NOT_SUPPORTED };
    const payment = await this.requirePayment(advertised.id);
    const sessionId = payment.metadata?.[SESSION_ID_METADATA_KEY];
    if (!sessionId || !/^payses_[A-Za-z0-9]+$/.test(sessionId))
      return { action: PaymentActions.NOT_SUPPORTED };
    const action =
      payment.status === "authorized"
        ? PaymentActions.AUTHORIZED
        : ["paid", "captured"].includes(payment.status)
          ? PaymentActions.SUCCESSFUL
          : payment.status === "voided"
            ? PaymentActions.CANCELED
            : ["failed", "expired"].includes(payment.status)
              ? PaymentActions.FAILED
              : PaymentActions.NOT_SUPPORTED;
    return {
      action,
      ...(action !== PaymentActions.NOT_SUPPORTED
        ? {
            data: {
              session_id: sessionId,
              amount: fromMinorUnits(payment.amount, payment.currency),
            },
          }
        : {}),
    };
  }

  protected async createSession(
    amount: BigNumberInput,
    currencyCode: string,
    data: Record<string, unknown> | undefined,
    context: PaymentProviderContext | undefined,
  ): Promise<MoyasarSessionData> {
    const currency = currencyCode.toUpperCase();
    const minorAmount = toMinorUnits(amount, currency);
    const sessionId = stringOrUndefined(data?.session_id);
    const callbackUrl = this.options_.callbackUrl;
    if (!sessionId || !/^payses_[A-Za-z0-9]+$/.test(sessionId))
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Native Moyasar session ID required",
      );

    if (callbackUrl !== undefined && !isHttpUrl(callbackUrl)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Moyasar: `callback_url` must be an absolute http(s) URL.",
      );
    }

    const description = [
      this.options_.paymentDescription ?? "Medusa order",
      sessionId && `(${sessionId})`,
    ]
      .filter(Boolean)
      .join(" ");

    try {
      const intent = await this.client_.createPaymentIntent({
        amount: minorAmount,
        currency,
        description,
        ...(callbackUrl !== undefined && { callback_url: callbackUrl }),
      });

      const metadata: Record<string, string> = {};
      if (sessionId) metadata[SESSION_ID_METADATA_KEY] = sessionId;

      if (
        intent.amount !== minorAmount ||
        intent.currency !== currency ||
        intent.status !== "created" ||
        Date.parse(intent.expires_at) <= Date.now()
      )
        throw Error("Moyasar intent binding mismatch");
      const unsigned = {
        intent_id: intent.id,
        client_secret: intent.client_secret,
        payment_id: randomUUID(),
        ...(sessionId !== undefined && { session_id: sessionId }),
        amount: intent.amount,
        currency: intent.currency,
        description,
        ...(callbackUrl !== undefined && { callback_url: callbackUrl }),
        publishable_api_key: this.options_.publishableKey,
        methods: this.options_.methods ?? DEFAULT_METHODS,
        manual: this.options_.capture === false,
        metadata,
        expires_at: intent.expires_at,
      };
      return { ...unsigned, binding: this.sign(unsigned) };
    } catch (error) {
      throw this.wrap("create the payment intent", error);
    }
  }

  protected statusFor(
    payment: MoyasarPayment,
    session: MoyasarSessionData,
  ): PaymentSessionStatusValue {
    if (
      SUCCESSFUL_STATUSES.has(payment.status) &&
      !this.matchesSession(payment, session)
    ) {
      this.logger_?.error(
        `Moyasar: payment ${payment.id} is ${payment.amount} ${payment.currency} but session ${session.session_id ?? session.intent_id} expects ${session.amount} ${session.currency}. Refusing to authorize it.`,
      );
      return PaymentSessionStatus.ERROR;
    }

    switch (payment.status) {
      case "authorized":
        return PaymentSessionStatus.AUTHORIZED;
      case "paid":
      case "captured":
        return PaymentSessionStatus.CAPTURED;
      case "initiated":
        return PaymentSessionStatus.REQUIRES_MORE;
      case "pending":
        return PaymentSessionStatus.PENDING;
      case "voided":
        return PaymentSessionStatus.CANCELED;
      case "refunded":
      case "failed":
      case "expired":
      case "verified":
      default:
        return PaymentSessionStatus.ERROR;
    }
  }

  protected matchesSession(
    payment: MoyasarPayment,
    session: MoyasarSessionData,
  ): boolean {
    return (
      payment.id === session.payment_id &&
      payment.amount === session.amount &&
      payment.currency.toUpperCase() === session.currency.toUpperCase()
    );
  }

  protected isAuthentic(event: MoyasarWebhookEvent): boolean {
    const secret = this.options_.webhookSecret;
    if (!secret || typeof event.secret_token !== "string") {
      return false;
    }

    return timingSafeEqual(digest(event.secret_token), digest(secret));
  }

  protected async findPayment(id: string): Promise<MoyasarPayment | undefined> {
    try {
      return await this.client_.retrievePayment(id);
    } catch (error) {
      if (error instanceof MoyasarApiError && error.isNotFound) {
        return undefined;
      }
      throw this.wrap("retrieve the payment", error);
    }
  }

  protected async requirePayment(id: string): Promise<MoyasarPayment> {
    const payment = await this.findPayment(id);
    if (!payment) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Moyasar: payment ${id} was not found. The shopper has not paid yet.`,
      );
    }
    return payment;
  }

  protected async findPaymentQuietly(
    id: string,
  ): Promise<MoyasarPayment | undefined> {
    try {
      return await this.findPayment(id);
    } catch (error) {
      this.logger_?.warn(
        `Moyasar: could not check payment ${id} before deleting its session: ${(error as Error).message}`,
      );
      return undefined;
    }
  }

  protected async cancelIntent(intentId: string): Promise<boolean> {
    try {
      await this.client_.cancelPaymentIntent(intentId);
      return true;
    } catch (error) {
      if (!(error instanceof MoyasarApiError && error.status < 500)) {
        this.logger_?.warn(
          `Moyasar: could not cancel payment intent ${intentId}: ${(error as Error).message}`,
        );
      }
      return false;
    }
  }

  private sign(data: Record<string, unknown>) {
    return createHmac("sha256", this.options_.bindingSecret)
      .update(
        JSON.stringify([
          "moyasar-native-v1",
          data.session_id,
          data.intent_id,
          data.payment_id,
          data.amount,
          data.currency,
          data.expires_at,
          data.client_secret,
          data.publishable_api_key,
          data.callback_url,
          data.methods,
          data.manual,
          data.metadata,
          data.description,
        ]),
      )
      .digest("hex");
  }
  private requireMatch(payment: MoyasarPayment, session: MoyasarSessionData) {
    if (!this.matchesSession(payment, session))
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Moyasar payment binding mismatch",
      );
  }
  protected sessionData(
    data: Record<string, unknown> | undefined,
  ): MoyasarSessionData {
    if (
      !data ||
      typeof data.binding !== "string" ||
      !/^[a-f0-9]{64}$/.test(data.binding)
    )
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Signed Moyasar session required",
      );
    const fields = [
      "session_id",
      "intent_id",
      "payment_id",
      "amount",
      "currency",
      "expires_at",
      "client_secret",
      "publishable_api_key",
      "callback_url",
      "methods",
      "manual",
      "metadata",
      "description",
      "binding",
    ];
    const clean = Object.fromEntries(fields.map((name) => [name, data[name]]));
    if (
      !timingSafeEqual(
        Buffer.from(this.sign(clean), "hex"),
        Buffer.from(data.binding, "hex"),
      )
    )
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Moyasar session binding mismatch",
      );
    return clean as MoyasarSessionData;
  }

  protected wrap(action: string, error: unknown): MedusaError {
    if (error instanceof MedusaError) {
      return error;
    }

    if (error instanceof MoyasarApiError) {
      const type =
        error.status === 404
          ? MedusaError.Types.NOT_FOUND
          : error.status < 500
            ? MedusaError.Types.NOT_ALLOWED
            : MedusaError.Types.UNEXPECTED_STATE;
      const detail = error.type ? ` (${error.type})` : "";
      return new MedusaError(
        type,
        `Moyasar: could not ${action}${detail}: ${error.message}`,
      );
    }

    return new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Moyasar: could not ${action}; reconcile any uncertain write before retrying`,
    );
  }
}

const WEBHOOK_ACTIONS: Partial<Record<string, PaymentActions>> = {
  payment_paid: PaymentActions.SUCCESSFUL,
  payment_captured: PaymentActions.SUCCESSFUL,
  payment_authorized: PaymentActions.AUTHORIZED,
  payment_failed: PaymentActions.FAILED,
  payment_faild: PaymentActions.FAILED,
  payment_expired: PaymentActions.FAILED,
  payment_voided: PaymentActions.CANCELED,
};

function parseWebhook(
  payload: ProviderWebhookPayload["payload"],
): MoyasarWebhookEvent | undefined {
  const body =
    payload.data && Object.keys(payload.data).length
      ? payload.data
      : rawJson(payload.rawData);

  if (
    !body ||
    typeof body !== "object" ||
    typeof (body as { type?: unknown }).type !== "string"
  ) {
    return undefined;
  }

  return body as unknown as MoyasarWebhookEvent;
}

function rawJson(raw: string | Buffer | undefined): unknown {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw.toString());
  } catch {
    return undefined;
  }
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function keyMode(key: string): "test" | "live" {
  return key.includes("_live_") ? "live" : "test";
}

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

function isExpiring(
  expiresAt: string,
  marginMs = INTENT_REFRESH_MARGIN_MS,
): boolean {
  const time = Date.parse(expiresAt);
  return Number.isNaN(time) || time - marginMs <= Date.now();
}

function hasMoyasarIntent(
  data: Record<string, unknown> | undefined,
): data is MoyasarSessionData {
  return (
    !!data &&
    typeof data.payment_id === "string" &&
    typeof data.intent_id === "string"
  );
}

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" && value.length ? value : undefined;
}

export default MoyasarProviderService;
