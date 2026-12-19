import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  AuthEvents,
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils";
import { createHmac } from "node:crypto";
import { authAbuseConfiguration, consumeAuthBudgets } from "./auth-abuse";
import { customerEmailIdentity } from "./customer-email/service";
import { merchantEmailIdentity } from "./merchant-email/identity";
import { merchantEmail } from "./email-address";
import { invalidateMerchantSessions } from "./merchant-email/session-fence";
import { confirmFreshConnectionStepup } from "./payment-connection/stepup";

export function passwordChangeInput(raw: unknown, actor: "customer" | "user") {
  const b = raw as Record<string, unknown>;
  if (
    !b ||
    Object.keys(b).sort().join() !== "current_password,mfa_code,new_password" ||
    typeof b.current_password !== "string" ||
    !b.current_password ||
    b.current_password.length > 128 ||
    typeof b.new_password !== "string" ||
    b.new_password.length < (actor === "user" ? 16 : 12) ||
    b.new_password.length > 128 ||
    b.current_password === b.new_password ||
    typeof b.mfa_code !== "string" ||
    (b.mfa_code !== "" && !/^\d{6,8}$/.test(b.mfa_code))
  )
    throw Error("Invalid password change");
  return {
    current: b.current_password,
    password: b.new_password,
    code: b.mfa_code,
  };
}

/** No posted email/actor/identity. Revoke before mutation and again afterward; never mint a replacement session. */
export async function changeOwnPassword(
  scope: MedusaContainer,
  actor: "customer" | "user",
  claims: {
    actor_type?: string;
    actor_id?: string;
    auth_identity_id?: string;
    iat?: number;
    purpose?: unknown;
  },
  raw: unknown,
) {
  const config = authAbuseConfiguration();
  if (
    !config ||
    process.env[
      actor === "customer"
        ? "CUSTOMER_AUTH_SECURITY_ENABLED"
        : "MERCHANT_AUTH_SECURITY_ENABLED"
    ] !== "true" ||
    claims.actor_type !== actor ||
    !claims.actor_id ||
    !claims.auth_identity_id ||
    claims.purpose ||
    !Number.isSafeInteger(claims.iat)
  )
    throw Error("Unavailable");
  const key = createHmac("sha256", config.secret)
    .update(`password-change:${actor}:${claims.actor_id}`)
    .digest("hex");
  const quota = await consumeAuthBudgets(scope, [
    { key: "password-change:global", max: 120, seconds: 900 },
    { key: "password-change:" + key, max: 5, seconds: 900 },
  ]);
  if (!quota.allowed) throw Error("Unavailable");
  const input = passwordChangeInput(raw, actor);
  const identityId = claims.auth_identity_id;
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='10s'",
    );
    await trx.raw("select pg_advisory_xact_lock(hashtextextended(?,74821))", [
      identityId,
    ]);
    const fenceId =
      (actor === "customer" ? "customer:" : "") + claims.auth_identity_id;
    const fence = await trx("merchant_session_fence")
      .where({ id: fenceId })
      .first("invalid_before");
    if (fence && claims.iat! * 1000 <= new Date(fence.invalid_before).getTime())
      throw Error("Sign in required");
    const owner = await scope
      .resolve(actor === "customer" ? Modules.CUSTOMER : Modules.USER)
      [actor === "customer" ? "retrieveCustomer" : "retrieveUser"](
        claims.actor_id,
      );
    const email = merchantEmail(owner.email);
    const { auth, identity } =
      actor === "customer"
        ? await customerEmailIdentity(scope, email)
        : await merchantEmailIdentity(scope, email);
    if (
      identity.id !== claims.auth_identity_id ||
      identity.app_metadata?.[actor === "customer" ? "user_id" : "customer_id"]
    )
      throw Error("Identity unavailable");
    await confirmFreshConnectionStepup(
      auth,
      identity.id,
      email,
      input.current,
      input.code,
    );
    // Separate committed writes: rollback of the lock transaction must never undo revocation.
    await invalidateMerchantSessions(scope, fenceId);
    try {
      const result = await auth.updateProvider("emailpass", {
        entity_id: email,
        password: input.password,
      });
      if (!result.success || result.authIdentity?.id !== identity.id)
        throw Error("Update unavailable");
    } finally {
      await invalidateMerchantSessions(scope, fenceId);
    }
    await scope.resolve(Modules.EVENT_BUS).emit({
      name: AuthEvents.CREDENTIALS_UPDATED,
      data: { auth_identity_id: identity.id, provider: "emailpass" },
    });
    return { success: true };
  });
}
