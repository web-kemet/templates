import { assertRecipientAllowed } from "./email-monitoring/service";
import type {
  MedusaContainer,
  INotificationModuleService,
  NotificationTypes,
  Logger,
} from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import {
  type EmailProvider,
  emailProviderConfiguration,
} from "./email-provider-configuration";
import BrevoNotificationService from "../modules/brevo-notifications/service";
import MerchantSendgridService from "../modules/sendgrid-notifications/service";
export type RenderedEmail = {
  subject: string;
  textContent: string;
  htmlContent: string;
};
export function emailNotification(
  to: string,
  message: RenderedEmail,
): NotificationTypes.ProviderSendNotificationDTO {
  return {
    to,
    channel: "email",
    template: "merchant-rendered-v1",
    content: {
      subject: message.subject,
      text: message.textContent,
      html: message.htmlContent,
    },
  };
}
/** Order callers MUST hold the durable dispatch journal. No retries/failover here. */
export async function sendOrderNotification(
  scope: MedusaContainer,
  to: string,
  message: RenderedEmail,
  orderId: string,
  delivery: { provider: EmailProvider; from: string },
  kind:
    | "paid-receipt-v1"
    | "shipment-receipt-v1"
    | "refund-result-v1" = "paid-receipt-v1",
) {
  try {
    await assertRecipientAllowed(scope, to);
    const result = await scope
      .resolve<INotificationModuleService>(Modules.NOTIFICATION)
      .createNotifications({
        ...emailNotification(to, message),
        from: delivery.from,
        resource_id: orderId,
        resource_type: "order",
        trigger_type:
          kind === "paid-receipt-v1"
            ? "merchant.paid-receipt.v1"
            : kind === "shipment-receipt-v1"
              ? "merchant.shipment-receipt.v1"
              : "merchant.refund-result.v1",
        idempotency_key: `${kind}:${orderId}`,
      });
    if (
      result?.status !== "success" ||
      result.provider_id !== delivery.provider
    )
      throw Error("Unconfirmed notification");
  } catch {
    throw Error("Email delivery unavailable");
  }
}
/** Security-token messages use the SAME Medusa provider class directly: never persist their content in native notification history. */
export async function sendConfidentialNotification(
  to: string,
  message: RenderedEmail,
  scope?: MedusaContainer,
  delivery?: ReturnType<typeof emailProviderConfiguration>,
) {
  await assertRecipientAllowed(scope, to);
  const config = delivery ?? emailProviderConfiguration();
  const options = { apiKey: config.key, from: config.from };
  const logger = {
    info() {},
    warn() {},
    error() {},
    debug() {},
    log() {},
  } as unknown as Logger;
  const provider =
    config.provider === "brevo"
      ? new BrevoNotificationService({}, options)
      : new MerchantSendgridService({ logger }, options);
  await provider.send(emailNotification(to, message));
}
