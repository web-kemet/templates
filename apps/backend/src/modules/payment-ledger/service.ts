import { MedusaService } from "@medusajs/framework/utils";
import { PaymentOwnership } from "./models/payment-ownership";
import { PaymentWebhookEvent } from "./models/payment-webhook-event";
import { GatewayAttempt } from "./models/gateway-attempt";
import { GatewayPaymentBinding } from "./models/gateway-payment-binding";
import { GatewayNotification } from "./models/gateway-notification";
export default class PaymentLedgerService extends MedusaService({
  GatewayAttempt,
  GatewayPaymentBinding,
  GatewayNotification,
  PaymentOwnership,
  PaymentWebhookEvent,
}) {}
