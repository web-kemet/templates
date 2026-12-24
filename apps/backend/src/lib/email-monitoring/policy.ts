import { createHash, timingSafeEqual } from "node:crypto";
import { merchantEmail } from "../email-address";
export const eventKinds = [
  "delivered",
  "hard_bounce",
  "soft_bounce",
  "blocked",
  "spam",
  "unsubscribed",
  "invalid_email",
  "deferred",
  "error",
  "request",
] as const;
export const suppressing = new Set([
  "hard_bounce",
  "blocked",
  "spam",
  "unsubscribed",
  "invalid_email",
]);
export function monitoringConfiguration(env: NodeJS.ProcessEnv = process.env) {
  const flag = env.BREVO_EVENT_MONITORING_ENABLED;
  if (flag !== undefined && !["true", "false"].includes(flag))
    throw Error("Invalid email monitoring flag");
  if (flag !== "true") return null;
  const token = env.BREVO_EVENT_WEBHOOK_TOKEN || "";
  if (
    !/^[a-zA-Z0-9_-]{43,128}$/.test(token) ||
    env.MERCHANT_EMAIL_PROVIDER !== "brevo"
  )
    throw Error("Invalid email monitoring configuration");
  return { token };
}
export function authenticEvent(header: unknown, token: string) {
  if (typeof header !== "string" || header.length > 256) return false;
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(header), hash(`Bearer ${token}`));
}
export function parseEvents(raw: unknown, now = Date.now()) {
  const batch = Array.isArray(raw) ? raw : [raw];
  if (!batch.length || batch.length > 50) throw Error("Invalid event batch");
  return batch.map((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw Error("Invalid email event");
    const v = value as Record<string, unknown>;
    const kind = v.event;
    const email = merchantEmail(v.email);
    const messageId = v["message-id"];
    const seconds = v.ts_event ?? v.ts;
    if (
      typeof kind !== "string" ||
      !(eventKinds as readonly string[]).includes(kind) ||
      typeof messageId !== "string" ||
      !messageId.length ||
      messageId.length > 512 ||
      /[\x00-\x1f]/.test(messageId) ||
      typeof seconds !== "number" ||
      !Number.isSafeInteger(seconds) ||
      seconds < 0 ||
      seconds * 1000 > now + 300000
    )
      throw Error("Invalid email event");
    const occurred = new Date(seconds * 1000);
    if (!Number.isFinite(occurred.getTime()))
      throw Error("Invalid email event");
    return {
      id: createHash("sha256")
        .update(JSON.stringify([email, messageId, kind, seconds]))
        .digest("hex"),
      email,
      kind,
      occurred_at: occurred,
      message_ref: createHash("sha256").update(messageId).digest("hex"),
    };
  });
}
export function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  return `${local.slice(0, 1)}…@${domain}`;
}
