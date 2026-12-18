import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { merchant } from "../route";
import { template } from "../../../../lib/bulk-import/spreadsheet";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    merchant(req);
    if (req.query.format !== "csv" && req.query.format !== "xlsx")
      throw Error("Format");
    const format = req.query.format;
    const language =
      req.query.language === undefined ? "en-ar" : req.query.language;
    if (language !== "en-ar" && language !== "tr") throw Error("Language");
    res.setHeader(
      "Content-Type",
      format === "csv"
        ? "text/csv; charset=utf-8"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="products-${language === "tr" ? "tr-" : ""}v1.${format}"`,
    );
    return res.send(await template(format, language));
  } catch {
    return res.status(400).json({ code: "template_unavailable" });
  }
}
