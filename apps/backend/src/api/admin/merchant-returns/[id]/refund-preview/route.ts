import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { connectionOwner } from "../../../../../lib/payment-connection/access";
import { previewPartialRefund } from "../../../../../lib/order-operations/partial-refund-preview";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    if (
      Object.keys(req.query).some(
        (k) => !["inspection_id", "refund_shipping"].includes(k),
      ) ||
      (req.query.refund_shipping !== undefined &&
        !["true", "false"].includes(String(req.query.refund_shipping))) ||
      typeof req.query.inspection_id !== "string"
    )
      throw Error();
    return res.json(
      await previewPartialRefund(
        req.scope,
        req.params.id,
        req.query.inspection_id,
        req.query.refund_shipping === "true",
      ),
    );
  } catch {
    return res.status(409).json({
      code: "partial_refund_preview_requires_reload_or_unsupported_allocation",
    });
  }
}
