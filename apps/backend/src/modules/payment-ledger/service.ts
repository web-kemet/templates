import { IyzicoRefundAttempt } from "./models/iyzico-refund-attempt";
import { IyzicoCheckoutAttempt } from "./models/iyzico-checkout-attempt";
import { GatewayMaintenanceAudit } from "./models/gateway-maintenance-audit";
import { GatewayCompletion } from "./models/gateway-completion";
import { GatewayWriteBarrier } from "./models/gateway-write-barrier";
import { GatewayCheckout } from "./models/gateway-checkout";
import { MedusaService } from "@medusajs/framework/utils";
import { PaymentOwnership } from "./models/payment-ownership";
import { PaymentWebhookEvent } from "./models/payment-webhook-event";
import { GatewayAttempt } from "./models/gateway-attempt";
import { GatewayPaymentBinding } from "./models/gateway-payment-binding";
import { GatewayNotification } from "./models/gateway-notification";
import { GatewayObservation } from "./models/gateway-observation";
export default class PaymentLedgerService extends MedusaService({
  IyzicoCheckoutAttempt,
  IyzicoRefundAttempt,
  GatewayMaintenanceAudit,
  GatewayWriteBarrier,
  GatewayCompletion,
  GatewayCheckout,
  GatewayObservation,
  GatewayAttempt,
  GatewayPaymentBinding,
  GatewayNotification,
  PaymentOwnership,
  PaymentWebhookEvent,
}) {}
