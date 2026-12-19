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
      Object.keys(req.query).sort().join() !== "inspection_id" ||
      typeof req.query.inspection_id !== "string"
    )
      throw Error();
    return res.json(
      await previewPartialRefund(
        req.scope,
        req.params.id,
        req.query.inspection_id,
      ),
    );
  } catch {
    return res
      .status(409)
      .json({
        code: "partial_refund_preview_requires_reload_or_unsupported_allocation",
      });
  }
}
