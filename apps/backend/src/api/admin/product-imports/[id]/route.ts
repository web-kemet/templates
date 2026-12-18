import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { merchant } from "../route";
import {
  readImport,
  confirmImport,
  cancelImport,
} from "../../../../lib/bulk-import/service";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    return res.json({
      job: await readImport(req.scope, merchant(req), req.params.id),
    });
  } catch {
    return res.status(404).json({ code: "import_unavailable" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const actor = merchant(req),
      b = req.body as Record<string, unknown>;
    if (!b || typeof b !== "object" || Array.isArray(b))
      throw Error("Invalid command");
    if (b.operation === "cancel" && Object.keys(b).length === 1)
      return res.json({
        job: await cancelImport(req.scope, actor, req.params.id),
      });
    if (
      b.operation !== "confirm" ||
      Object.keys(b).sort().join(",") !== "confirm,operation,preview_hash" ||
      typeof b.preview_hash !== "string"
    )
      throw Error("Invalid command");
    return res.json({
      job: await confirmImport(
        req.scope,
        actor,
        req.params.id,
        b.preview_hash,
        b.confirm === true,
      ),
    });
  } catch {
    return res
      .status(409)
      .json({
        code: "import_conflict",
        message:
          "Import unavailable, expired, catalog/setup changed, or another import is active. Reload the preview; never retry uncertain products automatically.",
      });
  }
}
