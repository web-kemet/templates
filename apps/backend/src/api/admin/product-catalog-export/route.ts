import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { exportProductCatalog } from "../../../lib/product-catalog-export";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (
    req.auth_context?.actor_type !== "user" ||
    !/^user_[A-Za-z0-9]+$/.test(req.auth_context.actor_id)
  )
    return res.status(403).json({ code: "merchant_required" });
  if (Object.keys(req.query).length)
    return res.status(400).json({ code: "invalid_export_filters" });
  try {
    const bytes = await exportProductCatalog(req.scope);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="product-catalog-report-v1.csv"',
    );
    return res.send(bytes);
  } catch {
    return res
      .status(422)
      .json({
        code: "catalog_export_unavailable",
        message:
          "Catalog report unavailable or exceeds 50 products, 200 variants or 4 MiB. No partial file is returned.",
      });
  }
}
