import { AbstractNotificationProviderService } from "@medusajs/framework/utils";
import type { NotificationTypes } from "@medusajs/framework/types";
import { sendBrevoMessage } from "../../lib/brevo-delivery";
import { renderedEmail } from "../../lib/notification-content";
import { merchantEmail } from "../../lib/email-address";
export default class BrevoNotificationService extends AbstractNotificationProviderService {
  static identifier = "merchant-brevo";
  private options: { key: string; from: string };
  constructor(_container: unknown, options: { apiKey: string; from: string }) {
    super();
    if (!options.apiKey || /[\r\n]/.test(options.apiKey))
      throw Error("Invalid email provider configuration");
    this.options = { key: options.apiKey, from: merchantEmail(options.from) };
  }
  async send(
    notification: NotificationTypes.ProviderSendNotificationDTO,
  ): Promise<NotificationTypes.ProviderSendNotificationResultsDTO> {
    try {
      const payload = renderedEmail(notification, this.options.from);
      await sendBrevoMessage(this.options, payload.to, payload.message);
      return {};
    } catch {
      throw Error("Email delivery unavailable");
    }
  }
}
