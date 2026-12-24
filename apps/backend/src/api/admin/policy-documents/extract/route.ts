import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  extractPolicy,
  MAX_POLICY_FILE_BYTES,
  type PolicyFormat,
} from "../../../../lib/policy-document/service";
export async function POST(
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
  const body = req.body as Record<string, unknown>;
  if (
    !body ||
    Object.keys(body).sort().join(",") !== "content,format" ||
    !["txt", "docx", "pdf"].includes(String(body.format)) ||
    typeof body.content !== "string" ||
    body.content.length > Math.ceil(MAX_POLICY_FILE_BYTES / 3) * 4 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      body.content,
    )
  )
    return res.status(400).json({ code: "invalid_document" });
  const bytes = Buffer.from(body.content, "base64");
  if (bytes.toString("base64") !== body.content)
    return res.status(400).json({ code: "invalid_document" });
  try {
    return res.json(await extractPolicy(bytes, body.format as PolicyFormat));
  } catch (error) {
    const code = error instanceof Error ? error.message : "invalid_document";
    const allowed = [
      "busy",
      "file_limits",
      "text_limits",
      "page_limits",
      "no_text",
      "protected_pdf",
      "parse_timeout",
      "invalid_document",
    ];
    if (code === "busy") res.setHeader("Retry-After", "60");
    return res
      .status(code === "busy" ? 429 : 422)
      .json({ code: allowed.includes(code) ? code : "invalid_document" });
  }
}
