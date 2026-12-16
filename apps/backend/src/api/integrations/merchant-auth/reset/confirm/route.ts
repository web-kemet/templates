import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { AuthEvents, Modules } from "@medusajs/framework/utils";
import {
  assertMerchantEmailBridge,
  merchantPassword,
} from "../../../../../lib/merchant-email/configuration";
import { merchantEmailIdentity } from "../../../../../lib/merchant-email/identity";
import { merchantEmailLimit } from "../../../../../lib/merchant-email/limits";
import {
  invalidateMerchantSessions,
  merchantClaims,
} from "../../../../../lib/merchant-email/session-fence";
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertMerchantEmailBridge(req.headers["x-merchant-auth-bridge"]);
    await merchantEmailLimit(req.scope, "reset-confirm", "global", 120, 0);
    const b = req.body as Record<string, unknown>;
    if (!b || Object.keys(b).join() !== "password") throw Error();
    const password = merchantPassword(b.password);
    const claims = merchantClaims(req);
    if (
      !claims ||
      claims.purpose !== "reset" ||
      !("provider" in claims) ||
      claims.provider !== "emailpass" ||
      typeof claims.jti !== "string" ||
      typeof claims.entity_id !== "string"
    )
      throw Error();
    const { auth, identity } = await merchantEmailIdentity(
      req.scope,
      claims.entity_id,
    );
    const consumed = await auth.consumePasswordResetToken({
      jti: claims.jti,
      provider: "emailpass",
      entity_id: claims.entity_id,
    });
    if (consumed.auth_identity_id !== identity.id) throw Error();
    // Consume first, then revoke, then change credentials. An uncertain failure requires a fresh link,
    // never a replay. Already-admitted in-flight operations cannot be retroactively undone.
    await invalidateMerchantSessions(req.scope, identity.id);
    const updated = await auth.updateProvider("emailpass", {
      entity_id: claims.entity_id,
      password,
    });
    if (!updated.success || updated.authIdentity?.id !== identity.id)
      throw Error();
    await req.scope
      .resolve(Modules.EVENT_BUS)
      .emit({
        name: AuthEvents.CREDENTIALS_UPDATED,
        data: { auth_identity_id: identity.id, provider: "emailpass" },
      });
    return res.json({ success: true });
  } catch {
    return res
      .status(400)
      .json({ code: "invalid_expired_used_or_unavailable" });
  }
}
