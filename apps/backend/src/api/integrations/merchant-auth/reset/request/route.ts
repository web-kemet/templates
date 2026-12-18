import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  generateJwtToken,
} from "@medusajs/framework/utils";
import {
  assertMerchantEmailBridge,
  merchantEmail,
} from "../../../../../lib/merchant-email/configuration";
import { merchantEmailIdentity } from "../../../../../lib/merchant-email/identity";
import {
  merchantEmailLimit,
  merchantEmailSendBudget,
} from "../../../../../lib/merchant-email/limits";
import { enqueueMerchantMail } from "../../../../../lib/merchant-email/queue";
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertMerchantEmailBridge(req.headers["x-merchant-auth-bridge"]);
  } catch {
    return res.status(503).json({ code: "merchant_email_unavailable" });
  }
  const started = Date.now();
  try {
    const body = req.body as Record<string, unknown>;
    if (
      !body || (body.locale !== undefined && !["en","ar","tr"].includes(String(body.locale))) ||
      Object.keys(body).some((k) => !["email", "locale"].includes(k))
    )
      throw Error();
    const email = merchantEmail(body.email);
    await merchantEmailSendBudget(req.scope);
    await merchantEmailLimit(req.scope, "reset-request", email);
    const { auth } = await merchantEmailIdentity(req.scope, email);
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
        actor_type: "user",
        purpose: "reset",
      },
      {
        secret: http.jwtSecret!,
        expiresIn: "900s",
        jwtOptions: { ...http.jwtOptions, jwtid: jti },
      },
    );
    await enqueueMerchantMail(
      req.scope,
      email,
      "reset",
      token,
      body.locale === "tr" ? "tr" : body.locale === "ar" ? "ar" : "en",
      new Date(expires_at).getTime(),
    );
  } catch {
    // Same status/body for unknown, throttled, disabled identity and delivery failure.
    req.scope
      .resolve(ContainerRegistrationKeys.LOGGER)
      .warn(
        "Merchant password recovery request not completed; no identity details logged.",
      );
  }
  // Minimum response time reduces (does not eliminate) timing differences. Edge abuse controls still required.
  const wait = Math.max(0, 1000 - (Date.now() - started));
  await new Promise((resolve) => setTimeout(resolve, wait));
  return res.status(202).json({ accepted: true });
}
