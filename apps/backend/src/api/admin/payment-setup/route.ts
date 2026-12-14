import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { paymentSetup } from "../../../lib/payment-setup";

// Medusa's /admin authentication protects this installation-only inventory.
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.json(paymentSetup());
}
