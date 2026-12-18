import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { merchant } from "../route";
import { importSetup } from "../../../../lib/bulk-import/service";
import { csvDownload } from "../../../../lib/bulk-import/spreadsheet";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    merchant(req);
    const setup = await importSetup(req.scope),
      products = req.scope.resolve(Modules.PRODUCT);
    const [categories, collections] = await Promise.all([
      products.listProductCategories({}, { take: 251, order: { id: "ASC" } }),
      products.listProductCollections({}, { take: 251, order: { id: "ASC" } }),
    ]);
    const rows: unknown[][] = [
      ["type", "id_or_code", "name_or_note"],
      ["shipping_point", setup.location_id, setup.location_name],
      ...setup.currencies.map((c) => ["currency", c, "Enabled store currency"]),
      ...categories.slice(0, 250).map((c) => ["category", c.id, c.name]),
      ...collections.slice(0, 250).map((c) => ["collection", c.id, c.title]),
    ];
    if (categories.length > 250 || collections.length > 250)
      rows.push([
        "notice",
        "truncated",
        "First 250 categories/collections by ID only; use catalog management to find other IDs",
      ]);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="product-import-reference-v1.csv"',
    );
    return res.send(csvDownload(rows));
  } catch {
    return res.status(400).json({ code: "import_reference_unavailable" });
  }
}
