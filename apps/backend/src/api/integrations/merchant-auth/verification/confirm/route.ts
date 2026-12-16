import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createHash } from "node:crypto";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  assertMerchantEmailBridge,
  merchantEmail,
} from "../../../../../lib/merchant-email/configuration";
import { merchantEmailIdentity } from "../../../../../lib/merchant-email/identity";
import { merchantEmailLimit } from "../../../../../lib/merchant-email/limits";
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertMerchantEmailBridge(req.headers["x-merchant-auth-bridge"]);
    await merchantEmailLimit(req.scope, "verify-confirm", "global", 120, 0);
    const b = req.body as Record<string, unknown>;
    if (
      !b ||
      Object.keys(b).join() !== "token" ||
      typeof b.token !== "string" ||
      !/^[A-Za-z0-9_-]{32,512}$/.test(b.token)
    )
      throw Error();
    const auth = req.scope.resolve(Modules.AUTH);
    const records = await req.scope
      .resolve(ContainerRegistrationKeys.PG_CONNECTION)("auth_verification")
      .select("entity_id", "auth_identity_id", "verified_at")
      .where({ entity_type: "merchant_email" })
      .whereNull("deleted_at")
      .whereRaw("provider_metadata->>'token_hash' = ?", [
        createHash("sha256").update(b.token).digest("hex"),
      ])
      .limit(2);
    if (records.length !== 1 || records[0].verified_at) throw Error();
    const record = records[0];
    const { identity } = await merchantEmailIdentity(
      req.scope,
      merchantEmail(record.entity_id),
    );
    if (identity.id !== record.auth_identity_id) throw Error();
    await auth.confirmAuthVerification({
      code: b.token,
      code_provider: "token",
      auth_identity_id: identity.id,
    });
    return res.json({ verified: true });
  } catch {
    return res.status(400).json({ code: "invalid_expired_or_used_link" });
  }
}
