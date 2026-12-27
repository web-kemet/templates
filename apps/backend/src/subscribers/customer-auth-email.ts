import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { runtimeCustomerEmailConfiguration } from "../lib/customer-email/configuration";
import { customerEmailEvent } from "../lib/customer-email/service";
import {
  openMerchantMail,
  type MailEnvelope,
} from "../lib/merchant-email/queue";
import { merchantMail } from "../lib/merchant-email/delivery";
import { sendConfidentialNotification } from "../lib/send-rendered-email";
export default async function customerAuthEmail({
  event,
  container,
}: SubscriberArgs<MailEnvelope>) {
  const config = await runtimeCustomerEmailConfiguration(container),
    mail = openMerchantMail(event.data, config);
  if (mail.expires <= Date.now() || !["en", "ar"].includes(mail.locale)) return;
  await sendConfidentialNotification(
    mail.email,
    merchantMail(mail.kind, mail.token, mail.locale, config.origin, "account/"),
    container,
    config.delivery,
  );
}
export const config: SubscriberConfig = {
  event: customerEmailEvent,
  context: { subscriberId: "customer-auth-email-v1" },
};
