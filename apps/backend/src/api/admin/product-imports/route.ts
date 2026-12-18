import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  actorId,
  listImports,
  previewImport,
} from "../../../lib/bulk-import/service";
export function merchant(req: AuthenticatedMedusaRequest) {
  if (req.auth_context?.actor_type !== "user") throw Error("Merchant required");
  return actorId(req.auth_context.actor_id);
}
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    return res.json({ jobs: await listImports(req.scope, merchant(req)) });
  } catch {
    return res.status(403).json({ code: "imports_unavailable" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const actor = merchant(req);
    const b = req.body as Record<string, unknown>;
    if (
      !b ||
      Object.keys(b).sort().join(",") !== "content,format" ||
      !["csv", "xlsx"].includes(String(b.format)) ||
      typeof b.content !== "string" ||
      b.content.length > 349528 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
        b.content,
      )
    )
      throw Error("Invalid file");
    const bytes = Buffer.from(b.content, "base64");
    if (bytes.toString("base64") !== b.content) throw Error("Invalid file");
    return res.json({
      job: await previewImport(
        req.scope,
        actor,
        bytes,
        b.format as "csv" | "xlsx",
      ),
    });
  } catch {
    return res.status(400).json({
      code: "invalid_import",
      message:
        "Use a supplied English/Arabic or Turkish template (recognized headers only), configured currencies and one linked shipping point. Maximum 200 variant rows, 50 products, 256 KiB and 10 uploads/day. Plain values only.",
    });
  }
}
