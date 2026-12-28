import type { MedusaContainer } from "@medusajs/framework/types";
import { connectNextSaudiOrderDocument } from "../lib/fiscal/native-order-documents";
/** Bounded local accounting intake only. NEVER calls a gateway or fiscal authority. */
export default async function saudiOrderDocuments(scope: MedusaContainer) {
  for (let i = 0; i < 20; i++) {
    const result = await connectNextSaudiOrderDocument(scope);
    if (result.state === "disabled" || result.state === "idle") break;
  }
}
export const config = { name: "saudi-order-documents", schedule: "* * * * *" };
