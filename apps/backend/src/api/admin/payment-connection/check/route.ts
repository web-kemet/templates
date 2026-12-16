import { assertConnectionWriteRequest } from "../../../../lib/payment-connection/write-request";
import { connectionCommand } from "../../../../lib/payment-connection/commands";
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
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req);
    if (process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED !== "true")
      throw Error();
    const b = connectionCommand("check", req.body);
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
