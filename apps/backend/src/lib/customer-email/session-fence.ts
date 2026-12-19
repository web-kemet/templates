import type {
  MedusaRequest,
  MedusaResponse,
  MedusaNextFunction,
} from "@medusajs/framework/http";
import { getAuthContextFromJwtToken } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
export function customerClaims(req: MedusaRequest) {
  const { http } = req.scope.resolve(
    ContainerRegistrationKeys.CONFIG_MODULE,
  ).projectConfig;
  return getAuthContextFromJwtToken(
    req.headers.authorization,
    http.jwtSecret!,
    ["bearer"],
    ["customer"],
    http.jwtPublicKey,
    http.jwtVerifyOptions ?? http.jwtOptions,
    req.scope.resolve(ContainerRegistrationKeys.LOGGER),
  );
}
export async function customerSessionFence(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  if (process.env.CUSTOMER_AUTH_SECURITY_ENABLED !== "true") return next();
  const session = req.session?.auth_context;
  // Anonymous/identity-registration requests remain possible. Invalid auth is still
  // rejected by native route authentication; this fence never supplies an actor.
  if (!req.headers.authorization && session?.actor_type !== "customer")
    return next();
  const claims =
    session?.actor_type === "customer" ? session : customerClaims(req);
  if (!claims || claims.actor_type !== "customer") return next();
  try {
    if (
      claims.purpose === "reset" ||
      !claims.auth_identity_id ||
      typeof claims.iat !== "number"
    )
      throw Error();
    const row = await req.scope
      .resolve(ContainerRegistrationKeys.PG_CONNECTION)(
        "merchant_session_fence",
      )
      .where({ id: "customer:" + claims.auth_identity_id })
      .first("invalid_before");
    if (row && claims.iat * 1000 <= new Date(row.invalid_before).getTime())
      throw Error();
    return next();
  } catch {
    return res.status(401).json({ code: "sign_in_required" });
  }
}
