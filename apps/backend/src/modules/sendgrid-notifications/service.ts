import { AbstractNotificationProviderService } from "@medusajs/framework/utils";
import { MailService } from "@sendgrid/mail";
import type { Logger, NotificationTypes } from "@medusajs/framework/types";
import { renderedEmail } from "../../lib/notification-content";
import { merchantEmail } from "../../lib/email-address";
/** Native Medusa provider using the official SDK, with an isolated account per instance.
 * The upstream Medusa adapter uses a process-global SDK singleton; that is unsafe
 * when customer-security email and order/merchant email have different accounts.
 */
export default class MerchantSendgridService extends AbstractNotificationProviderService {
  static identifier = "merchant-sendgrid";
  private sender: string;
  private client: MailService;
  constructor(
    _container: { logger: Logger },
    options: { apiKey: string; from: string },
  ) {
    super();
    if (
      !options.apiKey ||
      options.apiKey.length > 4096 ||
      /[\r\n]/.test(options.apiKey)
    )
      throw Error("Invalid email provider configuration");
    this.sender = merchantEmail(options.from);
    this.client = new MailService();
    this.client.setApiKey(options.apiKey);
    this.client.setTimeout(10000);
  }
  async send(
    notification: NotificationTypes.ProviderSendNotificationDTO,
  ): Promise<NotificationTypes.ProviderSendNotificationResultsDTO> {
    try {
      const payload = renderedEmail(notification, this.sender);
      const [response] = await this.client.send({
        to: payload.to,
        from: this.sender,
        subject: payload.message.subject,
        text: payload.message.textContent,
        html: payload.message.htmlContent,
      });
      if (response.statusCode !== 202) throw Error("Unconfirmed send");
      return {};
    } catch {
      throw Error("Email delivery unavailable");
    }
  }
}
