import {
  getAuthContextFromJwtToken,
  type MedusaRequest,
  type MedusaResponse,
  type MedusaNextFunction,
} from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
export function merchantClaims(req: MedusaRequest) {
  const { http } = req.scope.resolve(
    ContainerRegistrationKeys.CONFIG_MODULE,
  ).projectConfig;
  return getAuthContextFromJwtToken(
    req.headers.authorization,
    http.jwtSecret!,
    ["bearer"],
    ["user"],
    http.jwtPublicKey,
    http.jwtVerifyOptions ?? http.jwtOptions,
    req.scope.resolve(ContainerRegistrationKeys.LOGGER),
  );
}
export async function invalidateMerchantSessions(
  scope: MedusaContainer,
  identityId: string,
) {
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  await db.raw(
    `insert into merchant_session_fence (id,invalid_before) values (?,now()) on conflict (id) do update set invalid_before=greatest(merchant_session_fence.invalid_before,excluded.invalid_before),updated_at=now()`,
    [identityId],
  );
}
/** Reject pre-reset staff sessions/JWTs; machine API keys and customer auth remain native. */
export async function merchantSessionFence(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  if (process.env.MERCHANT_AUTH_SECURITY_ENABLED !== "true") return next();
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const refresh = req.originalUrl.split("?")[0] === "/auth/token/refresh";
    const session = req.session?.auth_context;
    // Do not let an invalid Basic header skip a stale session which native auth may fall back to.
    if (
      !refresh &&
      session?.actor_type !== "user" &&
      /^Basic\s/i.test(req.headers.authorization || "")
    )
      return next();
    const claims =
      session?.actor_type === "user"
        ? session
        : merchantClaims(req) || (refresh ? session : undefined);
    if (refresh && !claims) {
      const { http } = req.scope.resolve(
        ContainerRegistrationKeys.CONFIG_MODULE,
      ).projectConfig;
      const other = getAuthContextFromJwtToken(
        req.headers.authorization,
        http.jwtSecret!,
        ["bearer"],
        ["*"],
        http.jwtPublicKey,
        http.jwtVerifyOptions ?? http.jwtOptions,
        req.scope.resolve(ContainerRegistrationKeys.LOGGER),
      );
      if (other?.actor_type && other.actor_type !== "user") return next();
    }
    if (refresh && claims?.actor_type && claims.actor_type !== "user")
      return next();
    if (
      !claims ||
      claims.actor_type !== "user" ||
      !claims.auth_identity_id ||
      !claims.actor_id ||
      claims.purpose === "reset" ||
      typeof claims.iat !== "number"
    )
      throw Error();
    const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const row = await db("merchant_session_fence")
      .where({ id: claims.auth_identity_id })
      .first("invalid_before");
    if (row && claims.iat * 1000 <= new Date(row.invalid_before).getTime())
      throw Error();
    return next();
  } catch {
    return res.status(401).json({ code: "sign_in_required" });
  }
}
