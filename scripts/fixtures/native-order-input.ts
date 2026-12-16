// Type-level characterization of the pinned public API. Never executes an order call.
import type { CreateOrderDTO } from "@medusajs/framework/types";
const supported: CreateOrderDTO = {
  currency_code: "usd",
  no_notification: true,
};
const callerSelectedIdentity: CreateOrderDTO = {
  currency_code: "usd",
  // @ts-expect-error Pinned public create DTO does not support a caller-reserved order id.
  id: "order_reserved_fixture",
};
void supported;
void callerSelectedIdentity;
