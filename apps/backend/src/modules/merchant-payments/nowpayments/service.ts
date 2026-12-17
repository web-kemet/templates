import { asValue } from "@medusajs/framework/awilix";
import {
  AbstractPaymentProvider,
  ContainerRegistrationKeys,
  createMedusaContainer,
  Modules,
  PaymentActions,
} from "@medusajs/framework/utils";
import type {
  MedusaContainer,
  InitiatePaymentInput,
  AuthorizePaymentInput,
  UpdatePaymentInput,
  CapturePaymentInput,
  RefundPaymentInput,
  CancelPaymentInput,
  DeletePaymentInput,
  RetrievePaymentInput,
  GetPaymentStatusInput,
} from "@medusajs/framework/types";
import type GatewaySettingsService from "../../gateway-settings/service";
import NowpaymentsProvider from "../../nowpayments/service";
import { createVersionedInvoice } from "../../../lib/checkout-persistence/invoice-configuration";
import {
  nowpaymentsMerchantOptions,
  nowpaymentsPinnedCredentials,
} from "../../../lib/payment-connection/nowpayments-activation";
export class MerchantNowpaymentsProvider extends AbstractPaymentProvider<
  Record<string, never>
> {
  static identifier = "nowpayments";
  private scope: MedusaContainer;
  constructor(container: Record<string, unknown>) {
    super(container, {});
    this.scope = createMedusaContainer();
    this.scope.register({
      [ContainerRegistrationKeys.PG_CONNECTION]: asValue(
        (
          container.gatewaySettings as GatewaySettingsService
        ).merchantCheckoutDatabase(),
      ),
      paymentLedger: asValue(container.paymentLedger),
      [Modules.LOCKING]: asValue(container.locking),
    });
  }
  async initiatePayment(input: InitiatePaymentInput) {
    if (typeof input.data?.session_id !== "string")
      throw Error("Native session required");
    const selected = await nowpaymentsMerchantOptions(this.scope);
    return createVersionedInvoice(
      this.scope,
      selected,
      {
        session_id: input.data.session_id,
        amount: input.amount,
        currency_code: input.currency_code,
      },
      process.env,
      selected.credentialVersionId,
    );
  }
  private async provider(data: Record<string, unknown> | undefined) {
    const session = data?.session_id;
    if (typeof session !== "string" || !/^payses_[A-Za-z0-9]+$/.test(session))
      throw Error("Pinned crypto session required");
    const saved = await nowpaymentsPinnedCredentials(this.scope, session);
    return new NowpaymentsProvider(
      {
        paymentLedger: this.scope.resolve("paymentLedger"),
        locking: this.scope.resolve(Modules.LOCKING),
      },
      { ...saved.options, apiKey: saved.apiKey },
    );
  }
  async authorizePayment(input: AuthorizePaymentInput) {
    return (await this.provider(input.data)).authorizePayment(input);
  }
  async updatePayment(input: UpdatePaymentInput) {
    return (await this.provider(input.data)).updatePayment(input);
  }
  async capturePayment(input: CapturePaymentInput) {
    return (await this.provider(input.data)).capturePayment(input);
  }
  async refundPayment(input: RefundPaymentInput) {
    return (await this.provider(input.data)).refundPayment(input);
  }
  async cancelPayment(input: CancelPaymentInput) {
    return (await this.provider(input.data)).cancelPayment(input);
  }
  async deletePayment(input: DeletePaymentInput) {
    return (await this.provider(input.data)).deletePayment(input);
  }
  async retrievePayment(input: RetrievePaymentInput) {
    return (await this.provider(input.data)).retrievePayment(input);
  }
  async getPaymentStatus(input: GetPaymentStatusInput) {
    return (await this.provider(input.data)).getPaymentStatus(input);
  }
  async getWebhookActionAndData() {
    return { action: PaymentActions.NOT_SUPPORTED };
  }
}
