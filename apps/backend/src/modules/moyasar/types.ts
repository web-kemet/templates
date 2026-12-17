export type {
  MoyasarPayment,
  MoyasarPaymentMethod,
  MoyasarPaymentStatus,
  MoyasarSessionData,
  MoyasarWebhookEvent,
} from "../../integrations/moyasar/types";
export interface MoyasarOptions {
  secretKey: string;
  publishableKey: string;
  bindingSecret: string;
  webhookSecret: string;
  callbackUrl: string;
  capture?: boolean;
  methods?: ("creditcard" | "applepay" | "samsungpay" | "stcpay")[];
  paymentDescription?: string;
  timeoutMs?: number;
  maxNetworkRetries?: number;
}
