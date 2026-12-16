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
  disableConnectionDraft,
} from "../../../../lib/payment-connection/repository";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    const b = req.body as Record<string, unknown>;
    if (
      !b ||
      ![
        "confirmation,password,revision",
        "confirmation,mfa_code,password,revision",
      ].includes(Object.keys(b).sort().join()) ||
      b.confirmation !== "disable_draft" ||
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
    return res.json(await disableConnectionDraft(req.scope, actor, b.revision));
  } catch {
    return res
      .status(409)
      .json({ code: "draft_requires_reload_reauthentication_or_review" });
  }
}
