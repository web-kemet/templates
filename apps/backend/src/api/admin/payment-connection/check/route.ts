import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  connectionOwner,
  confirmConnectionPassword,
} from "../../../../lib/payment-connection/access";
import {
  admitConnectionStepup,
  checkConnectionMerchantRead,
} from "../../../../lib/payment-connection/repository";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    if (process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED !== "true")
      throw Error();
    const b = req.body as Record<string, unknown>;
    if (
      !b ||
      ![
        "confirmation,password,revision",
        "confirmation,mfa_code,password,revision",
      ].includes(Object.keys(b).sort().join()) ||
      b.confirmation !== "check_merchant_read" ||
      typeof b.revision !== "number" ||
      !Number.isSafeInteger(b.revision) ||
      b.revision < 0 ||
      b.revision >= 2147483647
    )
      throw Error();
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(
      req,
      b.password,
      b.mfa_code ?? "",
    );
    return res.json(
      await checkConnectionMerchantRead(req.scope, actor, b.revision),
    );
  } catch {
    return res
      .status(409)
      .json({ code: "draft_requires_reload_reauthentication_or_review" });
  }
}
