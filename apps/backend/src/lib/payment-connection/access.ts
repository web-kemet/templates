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
export async function connectionOwner(req: AuthenticatedMedusaRequest) {
  if (process.env.GATEWAY_SETTINGS_DRAFT_ENABLED !== "true")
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
  const user = await req.scope
    .resolve(Modules.USER)
    .retrieveUser(req.auth_context.actor_id);
  const auth = req.scope.resolve(Modules.AUTH);
  const identity = await auth.retrieveAuthIdentity(
    req.auth_context.auth_identity_id,
  );
  if (identity.app_metadata?.user_id !== user.id) throw Error("Owner required");
  return { user, auth, identity };
}
export async function confirmConnectionPassword(
  req: AuthenticatedMedusaRequest,
  password: unknown,
) {
  if (typeof password !== "string" || !password || password.length > 128)
    throw Error("Reauthentication required");
  const { auth, user, identity } = await connectionOwner(req);
  const result = await auth.authenticate("emailpass", {
    body: { email: user.email, password },
  });
  // Fresh MFA step-up is not implemented here: never accept an incomplete MFA challenge.
  if (
    !result.success ||
    result.authIdentity?.id !== identity.id ||
    result.mfaChallenge
  )
    throw Error("Reauthentication required");
  return user.id;
}
