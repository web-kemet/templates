import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendMerchantMail } from "../lib/merchant-email/delivery";
import {
  merchantEmailEvent,
  openMerchantMail,
  type MailEnvelope,
} from "../lib/merchant-email/queue";
export default async function merchantAuthEmail({
  event,
  container,
}: SubscriberArgs<MailEnvelope>) {
  const mail = openMerchantMail(event.data);
  if (mail.expires <= Date.now()) return; // Never deliver an already-expired challenge.
  await sendMerchantMail(
    mail.email,
    mail.kind,
    mail.token,
    mail.locale,
    container,
  );
}
export const config: SubscriberConfig = {
  event: merchantEmailEvent,
  // Preserve this historical ID across provider changes; do not duplicate queued subscriptions.
  context: { subscriberId: "merchant-auth-brevo" },
};
