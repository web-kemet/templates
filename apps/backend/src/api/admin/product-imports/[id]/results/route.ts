import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { merchant } from "../../route";
import { readImport } from "../../../../../lib/bulk-import/service";
import { csvDownload } from "../../../../../lib/bulk-import/spreadsheet";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const job = await readImport(req.scope, merchant(req), req.params.id);
    const rows = job.rows.map((r) => {
      const item = job.items.find((i) => i.handle === r.handle);
      return [
        r.line,
        r.handle,
        r.sku,
        r.errors.join(" | "),
        item?.state || job.state,
        item?.product_id || "",
        item?.code || "",
      ];
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="product-import-results-v1.csv"',
    );
    return res.send(
      csvDownload([
        [
          "line",
          "handle",
          "sku",
          "validation_errors",
          "state",
          "product_id",
          "result_code",
        ],
        ...rows,
      ]),
    );
  } catch {
    return res.status(404).json({ code: "import_unavailable" });
  }
}
