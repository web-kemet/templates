import { SendgridNotificationService } from "@medusajs/notification-sendgrid/dist/services/sendgrid";
import type { Logger, NotificationTypes } from "@medusajs/framework/types";
import { renderedEmail } from "../../lib/notification-content";
import { merchantEmail } from "../../lib/email-address";
/** Thin privacy wrapper over Medusa's supported provider, not another SendGrid client. */
export default class MerchantSendgridService extends SendgridNotificationService {
  static identifier = "merchant-sendgrid";
  private sender: string;
  constructor(
    container: { logger: Logger },
    options: { apiKey: string; from: string },
  ) {
    super(container, {
      api_key: options.apiKey,
      from: merchantEmail(options.from),
    });
    this.sender = merchantEmail(options.from);
  }
  async send(
    notification: NotificationTypes.ProviderSendNotificationDTO,
  ): Promise<NotificationTypes.ProviderSendNotificationResultsDTO> {
    try {
      renderedEmail(notification, this.sender);
      return await super.send(notification);
    } catch {
      throw Error("Email delivery unavailable");
    }
  }
}
