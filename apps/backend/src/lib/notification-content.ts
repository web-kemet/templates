import type { NotificationTypes } from "@medusajs/framework/types";
import { merchantEmail } from "./email-address";
export function renderedEmail(
  notification: NotificationTypes.ProviderSendNotificationDTO,
  from: string,
) {
  const content = notification?.content;
  if (
    notification?.channel !== "email" ||
    notification.template !== "merchant-rendered-v1" ||
    notification.attachments?.length ||
    notification.provider_data ||
    notification.data ||
    (notification.from && merchantEmail(notification.from) !== from) ||
    !content ||
    typeof content.subject !== "string" ||
    !content.subject ||
    content.subject.length > 320 ||
    /[\r\n]/.test(content.subject) ||
    typeof content.text !== "string" ||
    content.text.length > 100000 ||
    typeof content.html !== "string" ||
    content.html.length > 200000
  )
    throw Error("Invalid rendered email");
  return {
    to: merchantEmail(notification.to),
    message: {
      subject: content.subject,
      textContent: content.text,
      htmlContent: content.html,
    },
  };
}
