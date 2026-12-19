import { moyasarSequentialRefundsInstalled } from "../../lib/order-operations/moyasar-sequential-refund-install";
import {
  stripePartialRefundEvidence,
  type PartialRefundIdentity,
} from "../../integrations/stripe/partial-refund-evidence";
import { createHmac, timingSafeEqual } from "node:crypto";
import { asValue } from "@medusajs/framework/awilix";
import {
  AbstractPaymentProvider,
  ContainerRegistrationKeys,
  createMedusaContainer,
  PaymentActions,
} from "@medusajs/framework/utils";
import type {
  MedusaContainer,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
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
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  ProviderWebhookPayload,
  WebhookActionResult,
} from "@medusajs/framework/types";
import StripeProvider from "@medusajs/payment-stripe/dist/services/stripe-provider";
import IyzicoProvider from "../iyzico/service";
import MoyasarProvider from "../moyasar/service";
import { MoyasarClient } from "../../integrations/moyasar/client";
import { createHash } from "node:crypto";
import type GatewaySettingsService from "../gateway-settings/service";
import type { ConventionalGateway } from "../../lib/payment-connection/gateway-drafts";
import {
  reserveMerchantSession,
  merchantSessionConfiguration,
  merchantAmountMinor,
} from "../../lib/payment-connection/merchant-checkout";
type Options = { gateway: ConventionalGateway };
type Binding = Awaited<ReturnType<typeof merchantSessionConfiguration>>;
function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object")
    return (
      "{" +
      Object.keys(value)
        .sort()
        .map(
          (key) =>
            JSON.stringify(key) +
            ":" +
            canonical((value as Record<string, unknown>)[key]),
        )
        .join(",") +
      "}"
    );
  return JSON.stringify(value);
}
abstract class MerchantPaymentProvider extends AbstractPaymentProvider<Options> {
  protected readonly scope: MedusaContainer;
  protected readonly gateway: ConventionalGateway;
  constructor(container: Record<string, unknown>, options: Options) {
    super(container, options);
    this.gateway = options.gateway;
    if (!container.gatewaySettings || !container.paymentLedger)
      throw Error("Merchant provider requires gatewaySettings/paymentLedger");
    this.scope = createMedusaContainer();
    this.scope.register({
      [ContainerRegistrationKeys.PG_CONNECTION]: asValue(
        (
          container.gatewaySettings as GatewaySettingsService
        ).merchantCheckoutDatabase(),
      ),
      paymentLedger: asValue(container.paymentLedger),
    });
  }
  protected createProvider(binding: Binding): AbstractPaymentProvider<object> {
    const { credentials: c, bindingSecret, origin } = binding;
    if (this.gateway === "stripe")
      return new StripeProvider(
        {},
        {
          apiKey: c.secret_key,
          webhookSecret: c.webhook_secret,
          capture: false,
          automaticPaymentMethods: true,
        },
      );
    if (this.gateway === "iyzico")
      return new IyzicoProvider(
        { paymentLedger: this.scope.resolve("paymentLedger") },
        {
          apiKey: c.api_key,
          secretKey: c.secret_key,
          environment: "test",
          ...(binding.pin.configuration.refundIp
            ? { refundIp: binding.pin.configuration.refundIp }
            : {}),
          bindingSecret,
          callbackUrl: origin + "/api/iyzico-return",
        },
      );
    return new MoyasarProvider(
      {},
      {
        secretKey: c.secret_key,
        publishableKey: c.publishable_key,
        webhookSecret: c.webhook_secret,
        bindingSecret,
        callbackUrl: origin + "/en/moyasar-return",
        capture: false,
        methods: ["creditcard", "stcpay"],
      },
    );
  }
  private signature(binding: Binding, data: Record<string, unknown>) {
    return createHmac("sha256", binding.bindingSecret)
      .update(
        canonical([
          binding.pin.session_id,
          binding.pin.gateway,
          binding.pin.credential_version_id,
          binding.pin.amount_minor,
          binding.pin.currency,
          data,
        ]),
      )
      .digest("hex");
  }
  private output<T extends { data?: Record<string, unknown> }>(
    binding: Binding,
    result: T,
    signedPrior: Record<string, unknown> = {},
  ) {
    // Native Medusa shallow-merges provider outputs into persisted data. Sign that
    // same full projection, not only the latest provider's sparse response. Only
    // already-verified prior fields may survive; shopper initialization projections
    // are deliberately excluded from signedPrior.
    const providerData = JSON.parse(JSON.stringify(result.data || {}));
    const data = JSON.parse(
      JSON.stringify({ ...signedPrior, ...providerData }),
    );
    return {
      ...result,
      data: {
        ...data,
        merchant_session_id: binding.pin.session_id,
        merchant_signature: this.signature(binding, data),
      },
    };
  }
  private async bound(
    input: { data?: Record<string, unknown> },
    allowProjection = false,
  ) {
    const session = input.data?.merchant_session_id,
      signature = input.data?.merchant_signature;
    if (
      typeof session !== "string" ||
      !/^payses_[A-Za-z0-9]+$/.test(session) ||
      typeof signature !== "string" ||
      !/^[a-f0-9]{64}$/.test(signature)
    )
      throw Error("Merchant session proof required");
    const binding = await merchantSessionConfiguration(
      this.scope,
      this.gateway,
      session,
    );
    const data = { ...input.data };
    delete data.merchant_session_id;
    delete data.merchant_signature;
    const projection = {
      iyzico_checkout: data.iyzico_checkout,
      iyzico_projection_signature: data.iyzico_projection_signature,
    };
    delete data.iyzico_checkout;
    delete data.iyzico_projection_signature;
    if (
      !timingSafeEqual(
        Buffer.from(signature, "hex"),
        Buffer.from(this.signature(binding, data), "hex"),
      )
    )
      throw Error("Merchant session proof mismatch");
    return {
      binding,
      signedPrior: { ...data },
      data:
        allowProjection && this.gateway === "iyzico"
          ? { ...data, ...projection }
          : data,
      provider: this.createProvider(binding),
    };
  }
  async initiatePayment(
    input: InitiatePaymentInput,
  ): Promise<InitiatePaymentOutput> {
    const session = input.data?.session_id;
    if (typeof session !== "string")
      throw Error("Native merchant session required");
    const binding = await reserveMerchantSession(this.scope, this.gateway, {
      session_id: session,
      amount: input.amount,
      currency_code: input.currency_code,
    });
    const result = await this.createProvider(binding).initiatePayment({
      ...input,
      data: { session_id: session },
    });
    return this.output(binding, result);
  }
  async authorizePayment(
    input: AuthorizePaymentInput,
  ): Promise<AuthorizePaymentOutput> {
    const b = await this.bound(input);
    return this.output(
      b.binding,
      await b.provider.authorizePayment({ ...input, data: b.data }),
      b.signedPrior,
    );
  }
  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const b = await this.bound(input, true);
    if (
      merchantAmountMinor(input.amount, input.currency_code) !==
        b.binding.pin.amount_minor ||
      input.currency_code !== b.binding.pin.currency
    )
      throw Error("Merchant payment amount changes require reconciliation");
    return this.output(
      b.binding,
      await b.provider.updatePayment({ ...input, data: b.data }),
      b.signedPrior,
    );
  }
  async capturePayment(
    input: CapturePaymentInput,
  ): Promise<CapturePaymentOutput> {
    const b = await this.bound(input);
    return this.output(
      b.binding,
      await b.provider.capturePayment({ ...input, data: b.data }),
      b.signedPrior,
    );
  }
  /** Read-only recovery through the ORIGINAL signed session/version, never current selection. */
  async inspectOrderRefund(input: { data: Record<string, unknown> }) {
    const b = await this.bound(input),
      expected = Number(b.binding.pin.amount_minor),
      code = String(b.binding.pin.currency).toLowerCase();
    if (!Number.isSafeInteger(expected) || expected <= 0)
      throw Error("Exact refund amount required");
    if (this.gateway === "iyzico") {
      const id =
        "iyzrf_" +
        createHash("sha256").update(b.binding.pin.session_id).digest("hex");
      const rows = await this.scope
        .resolve<any>("paymentLedger")
        .listIyzicoRefundAttempts({ id }, { take: 1 });
      const row = rows[0];
      if (!row) return { state: "none" as const, reference: "" };
      if (
        !row.deleted_at &&
        row.state === "ready" &&
        row.receipt?.reference === id &&
        row.receipt.amount_minor === String(expected) &&
        String(row.receipt.currency).toLowerCase() === code
      ) {
        return { state: "succeeded" as const, reference: id };
      }
      return { state: "review_required" as const, reference: id };
    }
    if (this.gateway === "moyasar") {
      const id = b.data.payment_id;
      if (typeof id !== "string")
        throw Error("Original Moyasar payment required");
      const payment = await new MoyasarClient({
        secretKey: b.binding.credentials.secret_key,
        maxNetworkRetries: 0,
      }).retrievePayment(id);
      if (
        payment.id !== id ||
        payment.amount !== expected ||
        payment.currency.toLowerCase() !== code
      )
        throw Error("Moyasar payment mismatch");
      if (payment.refunded === expected)
        return { state: "succeeded" as const, reference: id };
      if (
        payment.refunded !== 0 ||
        !["paid", "captured"].includes(payment.status)
      )
        return { state: "review_required" as const, reference: id };
      return { state: "none" as const, reference: id };
    }
    const id = b.data.id;
    if (typeof id !== "string" || !/^pi_[A-Za-z0-9]+$/.test(id))
      throw Error("Original Stripe payment required");
    const read = async (path: string) => {
      const response = await fetch("https://api.stripe.com/v1/" + path, {
        headers: {
          authorization: "Bearer " + b.binding.credentials.secret_key,
        },
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw Error("Stripe refund inspection unavailable");
      return response.json();
    };
    const payment = await read("payment_intents/" + id);
    if (
      payment.id !== id ||
      payment.livemode !== false ||
      payment.currency !== code ||
      payment.amount_received !== expected ||
      payment.status !== "succeeded"
    )
      throw Error("Stripe captured payment mismatch");
    const refunds = await read("refunds?payment_intent=" + id + "&limit=100");
    if (!Array.isArray(refunds.data) || refunds.has_more !== false)
      throw Error("Stripe refund evidence incomplete");
    if (refunds.data.length === 0)
      return { state: "none" as const, reference: id };
    // Full-refund-only path. Multiple/partial/external adjustments stay explicit review.
    const refund = refunds.data[0];
    if (
      refunds.data.length !== 1 ||
      refund.payment_intent !== id ||
      refund.amount !== expected ||
      refund.currency !== code ||
      typeof refund.id !== "string" ||
      !/^re_[A-Za-z0-9]+$/.test(refund.id)
    )
      return { state: "review_required" as const, reference: id };
    return {
      state:
        refund.status === "succeeded"
          ? ("succeeded" as const)
          : refund.status === "pending"
            ? ("pending" as const)
            : ("review_required" as const),
      reference: refund.id,
    };
  }
  private async regionalPartialBinding(input: {
    data: Record<string, unknown>;
    target: PartialRefundIdentity;
    prior: PartialRefundIdentity[];
  }) {
    const b = await this.bound({ data: input.data });
    if (
      !["iyzico", "moyasar"].includes(this.gateway) ||
      b.binding.pin.environment !== "test" ||
      (this.gateway === "iyzico" && input.prior.length !== 0) ||
      !Array.isArray(input.prior) ||
      input.prior.some(
        (p) =>
          !/^mpfr_[a-f0-9]{64}$/.test(p.command_id) ||
          p.command_id === input.target.command_id ||
          !Number.isSafeInteger(p.amount_minor) ||
          p.amount_minor <= 0,
      ) ||
      new Set(input.prior.map((p) => p.command_id)).size !==
        input.prior.length ||
      !/^mpfr_[a-f0-9]{64}$/.test(input.target.command_id) ||
      !Number.isSafeInteger(input.target.amount_minor) ||
      input.target.amount_minor <= 0 ||
      input.target.amount_minor > Number(b.binding.pin.amount_minor)
    )
      throw Error(
        "Regional partial refund requires one exact original test command",
      );
    const db = this.scope.resolve<any>(ContainerRegistrationKeys.PG_CONNECTION);
    const guards = await db.raw(
      "select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname in ('merchant_regional_partial_receipt_begin','merchant_regional_partial_receipt_immutable','merchant_regional_partial_receipt_truncate','merchant_regional_partial_install_immutable','merchant_regional_partial_install_truncate')",
    );
    if (
      guards.rows[0].n !== 5 ||
      !(await db("merchant_regional_partial_refund_install").first())
    )
      throw Error("Regional refund authority unavailable");
    const moyasarHash = (
      target: PartialRefundIdentity,
      prior: PartialRefundIdentity[],
    ) =>
      createHmac("sha256", b.binding.bindingSecret)
        .update(
          JSON.stringify([
            "moyasar-partial-v1",
            b.binding.pin.session_id,
            b.data.payment_id,
            target.command_id,
            String(target.amount_minor),
            b.binding.pin.amount_minor,
            String(b.binding.pin.currency).toLowerCase(),
            ...(prior.length
              ? [prior.map((p) => [p.command_id, String(p.amount_minor)])]
              : []),
          ]),
        )
        .digest("hex");
    let priorMinor = 0;
    if (this.gateway === "moyasar") {
      if (
        input.prior.length > 98 ||
        (input.prior.length > 0 &&
          !(await moyasarSequentialRefundsInstalled(db)))
      )
        throw Error("Moyasar sequential authority required");
      const ids = new Set<string>();
      for (const previous of input.prior) {
        if (
          !/^mpfr_[a-f0-9]{64}$/.test(previous.command_id) ||
          ids.has(previous.command_id) ||
          previous.command_id === input.target.command_id ||
          !Number.isSafeInteger(previous.amount_minor) ||
          previous.amount_minor <= 0
        )
          throw Error("Invalid previous Moyasar command");
        ids.add(previous.command_id);
        const receipt = await db(
          "merchant_regional_partial_refund_receipt as x",
        )
          .join("merchant_partial_refund_effect as e", "e.id", "x.refund_id")
          .where({ "x.refund_id": previous.command_id })
          .first("x.*");
        if (
          !receipt ||
          receipt.provider_id !== "pp_moyasar_moyasar" ||
          receipt.session_id !== b.binding.pin.session_id ||
          receipt.payment_id !== b.data.payment_id ||
          receipt.amount_minor !== String(previous.amount_minor) ||
          receipt.currency !== String(b.binding.pin.currency).toLowerCase() ||
          receipt.prior_amount_minor !== String(priorMinor) ||
          receipt.request_hash !==
            moyasarHash(previous, input.prior.slice(0, ids.size - 1))
        )
          throw Error("Accounted original Moyasar receipt chain required");
        priorMinor += previous.amount_minor;
        if (!Number.isSafeInteger(priorMinor))
          throw Error("Unsafe previous Moyasar amount");
      }
      if (
        priorMinor + input.target.amount_minor >
        Number(b.binding.pin.amount_minor)
      )
        throw Error("Moyasar refund exceeds original capture");
    }
    const currency = String(b.binding.pin.currency).toLowerCase();
    const hash = createHmac("sha256", b.binding.bindingSecret)
      .update(
        JSON.stringify(
          this.gateway === "iyzico"
            ? [
                "refund-v2",
                b.binding.pin.session_id,
                b.data.token,
                String(b.data.currency),
                String(input.target.amount_minor),
                input.target.command_id,
                b.binding.credentials.api_key,
                b.binding.pin.configuration.refundIp,
              ]
            : [
                "moyasar-partial-v1",
                b.binding.pin.session_id,
                b.data.payment_id,
                input.target.command_id,
                String(input.target.amount_minor),
                b.binding.pin.amount_minor,
                currency,
                ...(input.prior.length
                  ? [
                      input.prior.map((p) => [
                        p.command_id,
                        String(p.amount_minor),
                      ]),
                    ]
                  : []),
              ],
        ),
      )
      .digest("hex");
    return { b, db, hash, currency, priorMinor };
  }
  private async inspectRegionalPartialRefund(input: {
    data: Record<string, unknown>;
    target: PartialRefundIdentity;
    prior: PartialRefundIdentity[];
  }) {
    const { b, db, hash, currency, priorMinor } =
      await this.regionalPartialBinding(input);
    if (this.gateway === "iyzico") {
      const id =
        "iyzrf_" +
        createHash("sha256").update(b.binding.pin.session_id).digest("hex");
      const rows = await this.scope
          .resolve<any>("paymentLedger")
          .listIyzicoRefundAttempts({ id }, { take: 1 }),
        row = rows[0];
      if (!row) return { state: "none" as const, reference: "" };
      if (
        row.deleted_at ||
        row.state !== "ready" ||
        row.session_id !== b.binding.pin.session_id ||
        row.request_hash !== hash ||
        row.receipt?.reference !== id ||
        row.receipt.amount_minor !== String(input.target.amount_minor) ||
        String(row.receipt.currency).toLowerCase() !== currency ||
        typeof row.receipt.payment_id !== "string"
      )
        return { state: "review_required" as const, reference: "" };
      return { state: "succeeded" as const, reference: id };
    }
    const row = await db("merchant_regional_partial_refund_receipt")
      .where({ refund_id: input.target.command_id })
      .first();
    if (row) {
      if (
        row.provider_id !== "pp_moyasar_moyasar" ||
        row.session_id !== b.binding.pin.session_id ||
        row.payment_id !== b.data.payment_id ||
        row.amount_minor !== String(input.target.amount_minor) ||
        row.currency !== currency ||
        row.request_hash !== hash ||
        row.prior_amount_minor !== String(priorMinor)
      )
        return { state: "review_required" as const, reference: "" };
      return {
        state: "succeeded" as const,
        reference: "moyrf_" + input.target.command_id.slice(5),
      };
    }
    if (typeof b.data.payment_id !== "string")
      throw Error("Original Moyasar payment required");
    const payment = await new MoyasarClient({
      secretKey: b.binding.credentials.secret_key,
      maxNetworkRetries: 0,
    }).retrievePayment(b.data.payment_id);
    if (
      payment.id !== b.data.payment_id ||
      payment.currency.toLowerCase() !== currency ||
      payment.amount !== Number(b.binding.pin.amount_minor) ||
      payment.refunded !== priorMinor ||
      !["paid", "captured", ...(priorMinor > 0 ? ["refunded"] : [])].includes(
        payment.status,
      )
    )
      return { state: "review_required" as const, reference: "" };
    return { state: "none" as const, reference: "" };
  }
  private async submitRegionalPartialRefund(input: {
    data: Record<string, unknown>;
    target: PartialRefundIdentity;
    prior: PartialRefundIdentity[];
  }) {
    const { b, db, hash, currency, priorMinor } =
      await this.regionalPartialBinding(input);
    const minor = BigInt(input.target.amount_minor);
    const amount = `${minor / 100n}.${String(minor % 100n).padStart(2, "0")}`;
    if (this.gateway === "iyzico") {
      if (!b.binding.pin.configuration.refundIp)
        throw Error("Original trusted refund IP required");
      await b.provider.refundPayment({
        data: b.data,
        amount,
        context: { idempotency_key: input.target.command_id },
      });
      return;
    }
    const result = await (
      b.provider as MoyasarProvider
    ).refundSequencedPaymentWithReceipt(
      {
        data: b.data,
        amount,
        context: { idempotency_key: input.target.command_id },
      },
      priorMinor,
    );
    const receipt = result.receipt;
    if (
      receipt.payment_id !== b.data.payment_id ||
      receipt.amount_minor !== String(input.target.amount_minor) ||
      receipt.currency !== currency ||
      receipt.captured_minor !== b.binding.pin.amount_minor ||
      receipt.prior_amount_minor !== String(priorMinor) ||
      receipt.cumulative_refunded_minor !==
        String(priorMinor + input.target.amount_minor)
    )
      throw Error("Exact Moyasar submission receipt required");
    await db("merchant_regional_partial_refund_receipt").insert({
      refund_id: input.target.command_id,
      provider_id: "pp_moyasar_moyasar",
      session_id: b.binding.pin.session_id,
      payment_id: receipt.payment_id,
      amount_minor: receipt.amount_minor,
      currency,
      request_hash: hash,
      prior_amount_minor: String(priorMinor),
    });
  }
  /** Read-only command-scoped partial-refund recovery; never submits money. */
  async inspectPartialOrderRefund(input: {
    data: Record<string, unknown>;
    target: PartialRefundIdentity;
    prior: PartialRefundIdentity[];
  }) {
    if (this.gateway !== "stripe")
      return this.inspectRegionalPartialRefund(input);
    const b = await this.bound({ data: input.data });
    const id = b.data.id,
      captured = Number(b.binding.pin.amount_minor),
      currency = String(b.binding.pin.currency).toLowerCase();
    if (
      typeof id !== "string" ||
      !/^pi_[A-Za-z0-9]+$/.test(id) ||
      b.binding.pin.environment !== "test"
    )
      throw Error("Original captured test payment required");
    // Validate requested identities before any network request.
    stripePartialRefundEvidence({
      payment_id: id,
      captured_minor: captured,
      currency,
      target: input.target,
      prior: input.prior,
      payment: null,
      refunds: null,
    });
    const read = async (path: string) => {
      const response = await fetch("https://api.stripe.com/v1/" + path, {
        method: "GET",
        headers: {
          authorization: "Bearer " + b.binding.credentials.secret_key,
        },
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok || !response.body)
        throw Error("Partial refund inspection unavailable");
      const reader = response.body.getReader();
      let size = 0;
      const chunks: Uint8Array[] = [];
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 262144)
            throw Error("Partial refund evidence exceeds limits");
          chunks.push(value);
        }
        return JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } finally {
        await reader.cancel();
      }
    };
    const payment = await read("payment_intents/" + id),
      refunds = await read("refunds?payment_intent=" + id + "&limit=100");
    return stripePartialRefundEvidence({
      payment_id: id,
      captured_minor: captured,
      currency,
      target: input.target,
      prior: input.prior,
      payment,
      refunds,
    });
  }
  /** One POST only; durable claim and reconciliation are owned by order operations. */
  async submitPartialOrderRefund(input: {
    data: Record<string, unknown>;
    target: PartialRefundIdentity;
    prior: PartialRefundIdentity[];
  }) {
    if (this.gateway !== "stripe")
      return this.submitRegionalPartialRefund(input);
    const b = await this.bound({ data: input.data });
    const id = b.data.id;
    if (
      typeof id !== "string" ||
      !/^pi_[A-Za-z0-9]+$/.test(id) ||
      b.binding.pin.environment !== "test"
    )
      throw Error("Original test payment required");
    stripePartialRefundEvidence({
      payment_id: id,
      captured_minor: Number(b.binding.pin.amount_minor),
      currency: String(b.binding.pin.currency).toLowerCase(),
      target: input.target,
      prior: input.prior,
      payment: null,
      refunds: null,
    });
    const response = await fetch("https://api.stripe.com/v1/refunds", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        authorization: "Bearer " + b.binding.credentials.secret_key,
        "content-type": "application/x-www-form-urlencoded",
        "idempotency-key": input.target.command_id,
      },
      body: new URLSearchParams({
        payment_intent: id,
        amount: String(input.target.amount_minor),
        "metadata[merchant_partial_refund_id]": input.target.command_id,
      }).toString(),
    });
    // Response is not monetary confirmation. Subsequent GET evidence must confirm this command.
    await response.body?.cancel();
    if (!response.ok)
      throw Error("Partial refund submission outcome requires inspection");
  }
  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const b = await this.bound(input);
    return this.output(
      b.binding,
      await b.provider.refundPayment({ ...input, data: b.data }),
      b.signedPrior,
    );
  }
  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const b = await this.bound(input);
    return this.output(
      b.binding,
      await b.provider.cancelPayment({ ...input, data: b.data }),
      b.signedPrior,
    );
  }
  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    const b = await this.bound(input);
    return this.output(
      b.binding,
      await b.provider.deletePayment({ ...input, data: b.data }),
      b.signedPrior,
    );
  }
  async retrievePayment(
    input: RetrievePaymentInput,
  ): Promise<RetrievePaymentOutput> {
    const b = await this.bound(input);
    return this.output(
      b.binding,
      await b.provider.retrievePayment({ ...input, data: b.data }),
      b.signedPrior,
    );
  }
  async getPaymentStatus(
    input: GetPaymentStatusInput,
  ): Promise<GetPaymentStatusOutput> {
    const b = await this.bound(input);
    return this.output(
      b.binding,
      await b.provider.getPaymentStatus({ ...input, data: b.data }),
      b.signedPrior,
    );
  }
  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"],
  ): Promise<WebhookActionResult> {
    if (this.gateway === "iyzico")
      return { action: PaymentActions.NOT_SUPPORTED };
    const event = payload.data as Record<string, unknown>;
    const raw =
      this.gateway === "stripe"
        ? (event?.data as { object?: { metadata?: Record<string, unknown> } })
            ?.object?.metadata
        : (event?.data as { metadata?: Record<string, unknown> })?.metadata;
    const session =
      this.gateway === "stripe" ? raw?.session_id : raw?.medusa_session_id;
    if (typeof session !== "string" || !/^payses_[A-Za-z0-9]+$/.test(session))
      return { action: PaymentActions.NOT_SUPPORTED };
    try {
      const binding = await merchantSessionConfiguration(
        this.scope,
        this.gateway,
        session,
      );
      const result =
        await this.createProvider(binding).getWebhookActionAndData(payload);
      if (result.data?.session_id && result.data.session_id !== session)
        return { action: PaymentActions.NOT_SUPPORTED };
      return result;
    } catch {
      return { action: PaymentActions.NOT_SUPPORTED };
    }
  }
}
export class MerchantStripeProvider extends MerchantPaymentProvider {
  static identifier = "stripe";
  constructor(c: Record<string, unknown>) {
    super(c, { gateway: "stripe" });
  }
}
export class MerchantIyzicoProvider extends MerchantPaymentProvider {
  static identifier = "iyzico";
  constructor(c: Record<string, unknown>) {
    super(c, { gateway: "iyzico" });
  }
}
export class MerchantMoyasarProvider extends MerchantPaymentProvider {
  static identifier = "moyasar";
  constructor(c: Record<string, unknown>) {
    super(c, { gateway: "moyasar" });
  }
}
