import { createHmac, timingSafeEqual } from "node:crypto";
import {
  AbstractPaymentProvider,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import type {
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
type Options = {
  apiKey: string;
  secretKey: string;
  environment: "test";
  callbackUrl: string;
  bindingSecret: string;
};
type Binding = {
  session_id: string;
  token: string;
  reference: string;
  basket_id: string;
  amount_minor: string;
  currency: string;
  checkout_url: string;
  binding: string;
};
/** Checkout Form is an auto-captured payment, never an authorization-only intent.
 * Not registered until the trusted cart projection and callback/handoff are accepted.
 */
export default class IyzicoProvider extends AbstractPaymentProvider<Options> {
  static identifier = "iyzico";
  protected readonly client_: IyzicoClient;
  private readonly options_: Options;
  static validateOptions(options: Record<string, unknown>) {
    if (
      options.environment !== "test" ||
      typeof options.bindingSecret !== "string" ||
      options.bindingSecret.length < 32 ||
      options.bindingSecret === options.secretKey ||
      options.bindingSecret === options.apiKey
    )
      throw Error("Independent iyzico test binding secret required");
    new IyzicoClient(options as Options);
  }
  constructor(container: Record<string, unknown>, options: Options) {
    super(container, options);
    IyzicoProvider.validateOptions(options);
    this.options_ = options;
    this.client_ = new IyzicoClient(options);
  }
  private signature(data: Omit<Binding, "binding">) {
    return createHmac("sha256", this.options_.bindingSecret)
      .update(
        JSON.stringify([
          data.session_id,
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
    // checkout_input must be assembled by a trusted native-cart server workflow.
    // It must never come directly from the public payment-session data payload.
    const sessionId = input.data?.session_id;
    const projection = input.data?.iyzico_checkout as
      | IyzicoCheckoutInput
      | undefined;
    if (
      typeof sessionId !== "string" ||
      !/^payses_[A-Za-z0-9]+$/.test(sessionId) ||
      !projection ||
      projection.reference !== sessionId ||
      iyzicoMinorUnits(projection.amount) !==
        iyzicoMinorUnits(String(input.amount)) ||
      projection.currency !== input.currency_code.toUpperCase()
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
    const result = await this.client_.initialize(projection);
    const data = { session_id: sessionId, ...result };
    return {
      id: result.token,
      data: { ...data, binding: this.signature(data) },
    };
  }
  private async state(data: unknown) {
    const bound = this.checked(data);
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
      iyzicoMinorUnits(String(input.amount)).toString() !== data.amount_minor ||
      input.currency_code.toUpperCase() !== data.currency
    )
      throw Error(
        "iyzico amount changes require reconciliation before replacement",
      );
    return { data };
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
  async refundPayment(
    _input: RefundPaymentInput,
  ): Promise<RefundPaymentOutput> {
    throw Error(
      "iyzico item-transaction refund integration is not enabled; no refund was submitted",
    );
  }
  async getWebhookActionAndData(
    _payload: ProviderWebhookPayload["payload"],
  ): Promise<WebhookActionResult> {
    return { action: PaymentActions.NOT_SUPPORTED };
  }
}
