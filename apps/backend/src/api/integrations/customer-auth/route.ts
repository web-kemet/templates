import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createHash } from "node:crypto";
import {
  AuthEvents,
  ContainerRegistrationKeys,
  generateJwtToken,
  Modules,
} from "@medusajs/framework/utils";
import { assertRuntimeCustomerBridge } from "../../../lib/customer-email/configuration";
import {
  customerEmailIdentity,
  customerEmailLimit,
  enqueueCustomerMail,
} from "../../../lib/customer-email/service";
import { customerClaims } from "../../../lib/customer-email/session-fence";
import { merchantEmail } from "../../../lib/email-address";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await assertRuntimeCustomerBridge(
      req.scope,
      req.headers["x-customer-auth-bridge"],
    );
  } catch {
    return res.status(503).json({ code: "customer_email_unavailable" });
  }
  const started = Date.now(),
    b = req.body as Record<string, unknown>;
  if (
    !b ||
    Object.keys(b).some(
      (k) => !["operation", "email", "locale", "password", "token"].includes(k),
    ) ||
    ![
      "reset-request",
      "reset-confirm",
      "verify-request",
      "verify-confirm",
    ].includes(String(b.operation))
  )
    return res.status(400).json({ code: "invalid_request" });
  const request = b.operation === "reset-request";
  try {
    const locale = b.locale === "ar" ? "ar" : "en";
    if (b.locale !== undefined && !["en", "ar"].includes(String(b.locale)))
      throw Error();
    if (request) {
      const email = merchantEmail(b.email);
      await customerEmailLimit(req.scope, "request-budget", "global", 100, 0);
      await customerEmailLimit(req.scope, "reset-request", email);
      const { auth } = await customerEmailIdentity(req.scope, email);
      const { jti, expires_at } = await auth.createPasswordResetToken({
        provider: "emailpass",
        entity_id: email,
        ttl_seconds: 900,
      });
      const { http } = req.scope.resolve(
        ContainerRegistrationKeys.CONFIG_MODULE,
      ).projectConfig;
      const token = generateJwtToken(
        {
          entity_id: email,
          provider: "emailpass",
          actor_type: "customer",
          purpose: "reset",
        },
        {
          secret: http.jwtSecret!,
          expiresIn: "900s",
          jwtOptions: { ...http.jwtOptions, jwtid: jti },
        },
      );
      await enqueueCustomerMail(
        req.scope,
        email,
        "reset",
        token,
        locale,
        new Date(expires_at).getTime(),
      );
    } else if (b.operation === "reset-confirm") {
      await customerEmailLimit(req.scope, "confirm-budget", "global", 120, 0);
      const claims = customerClaims(req),
        password = b.password;
      if (
        !claims ||
        claims.purpose !== "reset" ||
        !("provider" in claims) ||
        claims.provider !== "emailpass" ||
        typeof claims.jti !== "string" ||
        typeof claims.entity_id !== "string" ||
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 128
      )
        throw Error();
      const { auth, identity } = await customerEmailIdentity(
        req.scope,
        claims.entity_id,
      );
      const consumed = await auth.consumePasswordResetToken({
        jti: claims.jti,
        provider: "emailpass",
        entity_id: claims.entity_id,
      });
      if (consumed.auth_identity_id !== identity.id) throw Error();
      const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
      // Durable revocation precedes credential change. Unknown failure requires a fresh link.
      await db.raw(
        `insert into merchant_session_fence(id,invalid_before) values(?,now()) on conflict(id) do update set invalid_before=greatest(merchant_session_fence.invalid_before,excluded.invalid_before),updated_at=now()`,
        ["customer:" + identity.id],
      );
      const updated = await auth.updateProvider("emailpass", {
        entity_id: claims.entity_id,
        password,
      });
      if (!updated.success || updated.authIdentity?.id !== identity.id)
        throw Error();
      await req.scope.resolve(Modules.EVENT_BUS).emit({
        name: AuthEvents.CREDENTIALS_UPDATED,
        data: { auth_identity_id: identity.id, provider: "emailpass" },
      });
      return res.json({ success: true });
    } else if (b.operation === "verify-request") {
      const claims = customerClaims(req);
      if (
        !claims ||
        claims.purpose ||
        !claims.actor_id ||
        typeof claims.iat !== "number"
      )
        throw Error();
      const customer = await req.scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(claims.actor_id);
      const { auth, identity } = await customerEmailIdentity(
        req.scope,
        merchantEmail(customer.email),
      );
      if (identity.id !== claims.auth_identity_id) throw Error();
      const fence = await req.scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)(
          "merchant_session_fence",
        )
        .where({ id: "customer:" + identity.id })
        .first("invalid_before");
      if (
        fence &&
        claims.iat * 1000 <= new Date(fence.invalid_before).getTime()
      )
        throw Error();
      await customerEmailLimit(req.scope, "request-budget", "global", 100, 0);
      await customerEmailLimit(req.scope, "verify-request", customer.id);
      const verification = await auth.requestAuthVerification({
        auth_identity_id: identity.id,
        entity_id: merchantEmail(customer.email),
        entity_type: "customer_email",
        code_provider: "token",
      });
      if (
        !verification.verified_at &&
        verification.code &&
        verification.expires_at
      )
        await enqueueCustomerMail(
          req.scope,
          customer.email,
          "verify",
          verification.code,
          locale,
          new Date(verification.expires_at).getTime(),
        );
    } else {
      await customerEmailLimit(req.scope, "confirm-budget", "global", 120, 0);
      if (
        typeof b.token !== "string" ||
        !/^[A-Za-z0-9_-]{32,512}$/.test(b.token)
      )
        throw Error();
      const records = await req.scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)("auth_verification")
        .select("entity_id", "auth_identity_id", "verified_at")
        .where({ entity_type: "customer_email" })
        .whereNull("deleted_at")
        .whereRaw("provider_metadata->>'token_hash'=?", [
          createHash("sha256").update(b.token).digest("hex"),
        ])
        .limit(2);
      if (records.length !== 1 || records[0].verified_at) throw Error();
      const { auth, identity } = await customerEmailIdentity(
        req.scope,
        merchantEmail(records[0].entity_id),
      );
      if (records[0].auth_identity_id !== identity.id) throw Error();
      await auth.confirmAuthVerification({
        code: b.token,
        code_provider: "token",
        auth_identity_id: identity.id,
      });
      return res.json({ verified: true });
    }
  } catch {
    if (!request)
      return res
        .status(400)
        .json({ code: "invalid_expired_used_or_unavailable" });
    // Unknown identity, throttling and delivery failure have identical public responses.
  }
  if (request)
    await new Promise((r) =>
      setTimeout(r, Math.max(0, 1000 - (Date.now() - started))),
    );
  return res.status(202).json({ accepted: true });
}
