import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { checkoutCoordinationEnabled } from "../../../../lib/checkout-coordination";
import { handleOwnedCheckoutHttp } from "../../../../lib/checkout-persistence/owned-checkout-http";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  return handleOwnedCheckoutHttp(req, res, "submit", {
    enabled: checkoutCoordinationEnabled(),
  });
}
