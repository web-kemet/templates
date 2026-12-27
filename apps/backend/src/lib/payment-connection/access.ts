import { merchantClaims } from "../merchant-email/session-fence";
import { confirmFreshConnectionStepup } from "./stepup";
import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { vaultConfiguration } from "./vault";
export function connectionOwnerIds(env: NodeJS.ProcessEnv = process.env) {
  const owners = (env.GATEWAY_SETTINGS_OWNER_IDS || "").split(",");
  if (
    !owners.length ||
    owners.length > 20 ||
    new Set(owners).size !== owners.length ||
    owners.some((v) => !/^user_[A-Za-z0-9]+$/.test(v))
  )
    throw Error("Owner setup missing");
  return owners;
}
export async function connectionOwner(
  req: AuthenticatedMedusaRequest,
  purpose: "payment" | "email" | "fiscal" = "payment",
) {
  if (
    (purpose === "email"
      ? process.env.EMAIL_PROVIDER_SETTINGS_ENABLED
      : purpose === "fiscal"
        ? process.env.SAUDI_FISCAL_SETTINGS_ENABLED
        : process.env.GATEWAY_SETTINGS_DRAFT_ENABLED) !== "true"
  )
    throw Error("Draft setup disabled");
  vaultConfiguration();
  const owners = connectionOwnerIds();
  // Native admin authentication still validates bearer/MFA. Machine keys/cookie-only calls cannot manage secrets.
  if (
    !/^Bearer\s+\S+$/i.test(req.headers.authorization || "") ||
    req.auth_context?.actor_type !== "user" ||
    !owners.includes(req.auth_context.actor_id)
  )
    throw Error("Owner required");
  // Native admin auth can select a cookie session before a Bearer header. Verify the
  // actual Bearer independently; a valid owner cookie plus arbitrary header is not enough.
  const claims = merchantClaims(req);
  if (
    !claims ||
    claims.purpose === "reset" ||
    claims.actor_id !== req.auth_context.actor_id ||
    !claims.auth_identity_id ||
    claims.auth_identity_id !== req.auth_context.auth_identity_id ||
    (claims.mfa_enabled &&
      (!claims.mfa_challenge_completed_at ||
        !Number.isFinite(
          new Date(claims.mfa_challenge_completed_at).getTime(),
        ) ||
        new Date(claims.mfa_challenge_completed_at).getTime() > Date.now()))
  )
    throw Error("Owner bearer required");
  const user = await req.scope
    .resolve(Modules.USER)
    .retrieveUser(req.auth_context.actor_id);
  const auth = req.scope.resolve(Modules.AUTH);
  const identity = await auth.retrieveAuthIdentity(
    req.auth_context.auth_identity_id,
  );
  if (
    user.id !== req.auth_context.actor_id ||
    identity.id !== claims.auth_identity_id ||
    identity.app_metadata?.user_id !== user.id
  )
    throw Error("Owner required");
  return { user, auth, identity };
}
export async function confirmConnectionPassword(
  req: AuthenticatedMedusaRequest,
  password: unknown,
  code: unknown = "",
  purpose: "payment" | "email" | "fiscal" = "payment",
) {
  const { auth, user, identity } = await connectionOwner(req, purpose);
  await confirmFreshConnectionStepup(
    auth,
    identity.id,
    user.email,
    password,
    code,
  );
  return user.id;
}
