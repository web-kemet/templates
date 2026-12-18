import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import {
  merchantEmail,
  merchantEmailConfiguration,
} from "../../../lib/merchant-email/configuration";
import { merchantEmailIdentity } from "../../../lib/merchant-email/identity";
import {
  merchantEmailLimit,
  merchantEmailSendBudget,
} from "../../../lib/merchant-email/limits";
import { enqueueMerchantMail } from "../../../lib/merchant-email/queue";
async function owner(req: AuthenticatedMedusaRequest) {
  merchantEmailConfiguration();
  if (!req.auth_context?.actor_id || req.auth_context.actor_type !== "user")
    throw Error();
  const user = await req.scope
    .resolve(Modules.USER)
    .retrieveUser(req.auth_context.actor_id);
  const result = await merchantEmailIdentity(
    req.scope,
    merchantEmail(user.email),
  );
  if (result.identity.id !== req.auth_context.auth_identity_id) throw Error();
  return result;
}
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const { auth, user, identity } = await owner(req);
    const records = await auth.listAuthVerifications(
      {
        auth_identity_id: identity.id,
        entity_id: merchantEmail(user.email),
        entity_type: "merchant_email",
      },
      { take: 2 },
    );
    return res.json({
      enabled: true,
      email_verified: records.length === 1 && Boolean(records[0].verified_at),
    });
  } catch {
    return res.status(503).json({ code: "merchant_email_unavailable" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const b = req.body as Record<string, unknown>;
    if (!b || (b.locale !== undefined && !["en","ar","tr"].includes(String(b.locale))) || Object.keys(b).some((k) => k !== "locale")) throw Error();
    const { auth, user, identity } = await owner(req);
    await merchantEmailLimit(req.scope, "verify-request", user.id);
    await merchantEmailSendBudget(req.scope);
    const verification = await auth.requestAuthVerification({
      auth_identity_id: identity.id,
      entity_id: merchantEmail(user.email),
      entity_type: "merchant_email",
      code_provider: "token",
    });
    if (!verification.verified_at && verification.code)
      await enqueueMerchantMail(
        req.scope,
        user.email,
        "verify",
        verification.code,
        b.locale === "tr" ? "tr" : b.locale === "ar" ? "ar" : "en",
        verification.expires_at
          ? new Date(verification.expires_at).getTime()
          : Date.now(),
      );
    return res.status(202).json({ accepted: true });
  } catch {
    return res
      .status(409)
      .json({ code: "verification_unavailable_or_limited" });
  }
}
