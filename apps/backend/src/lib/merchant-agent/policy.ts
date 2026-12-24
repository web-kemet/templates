import { createHash, randomBytes } from "node:crypto";
export class AgentError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}
export const copyFields = [
  "title_en",
  "title_ar",
  "description_en",
  "description_ar",
] as const;
export function enabled() {
  if (
    process.env.MERCHANT_AGENT_ENABLED !== "true" ||
    process.env.MERCHANT_AUTH_SECURITY_ENABLED !== "true"
  )
    throw new AgentError(503, "agent_access_disabled");
}
export function record(raw: unknown, keys: string[]) {
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    Object.keys(raw).some((k) => !keys.includes(k))
  )
    throw new AgentError(400, "invalid_request");
  return raw as Record<string, unknown>;
}
export function text(value: unknown, max: number, optional = false) {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (!optional && !value.trim()) ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
  )
    throw new AgentError(400, "invalid_request");
  return value.trim();
}
export function identifier(value: unknown, prefix: string) {
  const id = text(value, 100);
  if (!new RegExp(`^${prefix}_[A-Za-z0-9]+$`).test(id))
    throw new AgentError(400, "invalid_request");
  return id;
}
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const mintToken = () => "bsa_" + randomBytes(32).toString("base64url");
export function bearer(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^Bearer bsa_[A-Za-z0-9_-]{43}$/.test(value)
  )
    throw new AgentError(401, "invalid_agent_key");
  return value.slice(7);
}
export function proposal(raw: unknown) {
  const b = record(raw, ["product_id", "expected_updated_at", "changes"]);
  const product_id = identifier(b.product_id, "prod");
  const expected_updated_at = text(b.expected_updated_at, 40);
  if (!Number.isFinite(Date.parse(expected_updated_at)))
    throw new AgentError(400, "invalid_request");
  const changes = record(b.changes, [...copyFields]);
  if (!Object.keys(changes).length)
    throw new AgentError(400, "invalid_request");
  for (const key of Object.keys(changes))
    changes[key] = text(
      changes[key],
      key.startsWith("title") ? 200 : 5000,
      key.startsWith("description"),
    );
  return { product_id, expected_updated_at, changes };
}
/** Catalog copy, including drafts, only: arbitrary metadata, supplier notes and customer/order data never leave this boundary. */
export function productView(p: any) {
  const copy: Record<string, string> = {};
  for (const key of [...copyFields, "title_tr", "description_tr"])
    if (typeof p.metadata?.[key] === "string")
      copy[key] = p.metadata[key].slice(
        0,
        key.startsWith("title") ? 200 : 5000,
      );
  return {
    id: p.id,
    title: String(p.title || "").slice(0, 200),
    status: p.status,
    updated_at: p.updated_at,
    copy,
  };
}
