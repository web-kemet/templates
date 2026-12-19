import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import type { MedusaContainer } from "@medusajs/framework/types";
import type {
  MedusaRequest,
  MedusaResponse,
  MedusaNextFunction,
} from "@medusajs/framework/http";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

export function authAbuseConfiguration(env: NodeJS.ProcessEnv = process.env) {
  if (
    env.AUTH_RATE_LIMIT_ENABLED !== undefined &&
    !["true", "false"].includes(env.AUTH_RATE_LIMIT_ENABLED)
  )
    throw Error("Invalid auth rate-limit flag");
  if (env.AUTH_RATE_LIMIT_ENABLED !== "true") return null;
  const secret = env.AUTH_RATE_LIMIT_SECRET || "";
  if (
    !/^[a-fA-F0-9]{64}$/.test(secret) ||
    [
      env.JWT_SECRET,
      env.COOKIE_SECRET,
      env.MERCHANT_AUTH_BRIDGE_SECRET,
      env.CUSTOMER_AUTH_BRIDGE_SECRET,
    ].includes(secret)
  )
    throw Error("Independent AUTH_RATE_LIMIT_SECRET required");
  return { secret };
}
export function authAbuseTarget(url: string, method: string) {
  let path: string;
  try {
    path = decodeURIComponent(new URL(url, "http://local.invalid").pathname)
      .replace(/\/+$/, "")
      .toLowerCase();
  } catch {
    return null;
  }
  if (path === "/auth/emailpass/user" && method === "POST")
    return { kind: "closed" as const };
  const emailpassActor = /^\/auth\/([^/]+)\/emailpass(?:\/.*)?$/.exec(path);
  if (emailpassActor && !["customer", "user"].includes(emailpassActor[1]))
    return { kind: "closed" as const };
  const match =
    /^\/auth\/(customer|user)\/emailpass(?:\/(register|callback))?$/.exec(path);
  if (!match) return null;
  if (
    method !== "POST" ||
    match[2] === "callback" ||
    (match[1] === "user" && match[2] === "register")
  )
    return { kind: "closed" as const };
  return {
    kind: match[2] === "register" ? ("register" as const) : ("login" as const),
    actor: match[1],
  };
}
export function authPeer(req: Pick<MedusaRequest, "socket">) {
  // Do not trust req.ip, X-Forwarded-For or X-Real-IP without a deployed proxy boundary.
  const raw = req.socket?.remoteAddress || "";
  const value = raw.startsWith("::ffff:") ? raw.slice(7) : raw;
  return isIP(value) ? value : "unknown-peer";
}
type Budget = { key: string; max: number; seconds: number };
/** Existing native PostgreSQL infrastructure; atomic persistent counters, not process memory. */
export async function consumeAuthBudgets(
  scope: MedusaContainer,
  budgets: Budget[],
) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    await trx.raw("set local statement_timeout='2000ms'");
    // Earlier budgets remain charged when a later one rejects. Denied traffic must
    // not receive unlimited identity-key creation or a quota refund.
    for (const b of budgets) {
      const result = await trx.raw(
        `insert into merchant_email_limit(id,count,last_at,expires_at) values(?,1,clock_timestamp(),clock_timestamp()+(?*interval '1 second'))
      on conflict(id) do update set count=case when merchant_email_limit.expires_at<=clock_timestamp() then 1 else merchant_email_limit.count+1 end,
      last_at=clock_timestamp(),updated_at=clock_timestamp(),expires_at=case when merchant_email_limit.expires_at<=clock_timestamp() then clock_timestamp()+(?*interval '1 second') else merchant_email_limit.expires_at end
      where merchant_email_limit.expires_at<=clock_timestamp() or merchant_email_limit.count<? returning id`,
        [b.key, b.seconds, b.seconds, b.max],
      );
      if (result.rows.length !== 1) {
        const row = await trx("merchant_email_limit")
          .where({ id: b.key })
          .first("expires_at");
        return {
          allowed: false,
          retry: Math.max(
            1,
            Math.min(
              b.seconds,
              Math.ceil(
                (new Date(row.expires_at).getTime() - Date.now()) / 1000,
              ),
            ),
          ),
        };
      }
    }
    return { allowed: true, retry: 0 };
  });
}
export async function enforceAuthBudget(
  req: MedusaRequest,
  res: MedusaResponse,
  kind: "login" | "register" | "complete",
  actor: string,
  subject: string,
) {
  const config = authAbuseConfiguration();
  if (!config) return true;
  const key = (dimension: string, value: string) =>
    "auth-abuse:" +
    createHmac("sha256", config.secret)
      .update(JSON.stringify([kind, actor, dimension, value]))
      .digest("hex");
  const result = await consumeAuthBudgets(req.scope, [
    {
      key: key("global", "installation"),
      max: kind === "register" ? 60 : 300,
      seconds: 60,
    },
    {
      key: key("peer", authPeer(req)),
      max: kind === "register" ? 60 : 300,
      seconds: kind === "register" ? 900 : 300,
    },
    {
      key: key("identity", subject),
      max: kind === "register" ? 10 : kind === "complete" ? 30 : 20,
      seconds: 900,
    },
  ]);
  if (result.allowed) return true;
  res.setHeader("Retry-After", String(result.retry));
  res.status(429).json({
    code: "try_later",
    message: "Unable to continue. Please try again later.",
  });
  return false;
}
export async function authAbuseMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  try {
    if (!authAbuseConfiguration()) return next();
    const target = authAbuseTarget(
      req.originalUrl || req.url,
      req.method,
    );
    if (!target) return next();
    res.setHeader("Cache-Control", "private, no-store");
    if (target.kind === "closed")
      return res.status(404).json({ code: "unavailable" });
    const body = req.body as Record<string, unknown>;
    if (
      !body ||
      typeof body.email !== "string" ||
      body.email.length > 254 ||
      !/^\S+@\S+\.\S+$/.test(body.email.trim()) ||
      typeof body.password !== "string" ||
      body.password.length > 128 ||
      body.password.length < (target.kind === "register" ? 12 : 1)
    )
      return res.status(400).json({ code: "invalid_authentication" });
    if (
      await enforceAuthBudget(
        req,
        res,
        target.kind,
        target.actor,
        body.email.trim().toLowerCase(),
      )
    )
      return next();
  } catch {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Retry-After", "60");
    return res.status(503).json({ code: "authentication_unavailable" });
  }
}
export async function registrationAbuseMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  try {
    if (!authAbuseConfiguration()) return next();
    res.setHeader("Cache-Control", "private, no-store");
    const identity = (
      req as MedusaRequest & { auth_context?: { auth_identity_id?: string } }
    ).auth_context?.auth_identity_id;
    if (!identity) return res.status(401).json({ code: "sign_in_required" });
    if (await enforceAuthBudget(req, res, "complete", "customer", identity))
      return next();
  } catch {
    res.setHeader("Retry-After", "60");
    return res.status(503).json({ code: "authentication_unavailable" });
  }
}
