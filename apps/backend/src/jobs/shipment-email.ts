import type { MedusaContainer } from "@medusajs/framework/types";
import { dispatchShipmentEmail } from "../lib/order-email/shipment";
export default async function shipmentEmail(scope: MedusaContainer) {
  try {
    await dispatchShipmentEmail(scope);
  } catch {
    throw Error("Shipment email processing unavailable");
  }
}
export const config = { name: "shipment-email", schedule: "* * * * *" };
