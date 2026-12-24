import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  connectionOwner,
  confirmConnectionPassword,
} from "../../../lib/payment-connection/access";
import { assertConnectionWriteRequest } from "../../../lib/payment-connection/write-request";
import { admitConnectionStepup } from "../../../lib/payment-connection/repository";
import {
  readMoyasarOnboarding,
  revealMoyasarChallenge,
  revealMoyasarCommand,
} from "../../../lib/payment-connection/moyasar-onboarding";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    return res.json(await readMoyasarOnboarding(req.scope));
  } catch {
    return res.status(403).json({ code: "moyasar_onboarding_unavailable" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req);
    const command = revealMoyasarCommand(req.body);
    await admitConnectionStepup(req.scope);
    await confirmConnectionPassword(req, command.password, command.mfa_code);
    return res.json(await revealMoyasarChallenge(req.scope, command.event_id));
  } catch {
    return res
      .status(409)
      .json({ code: "moyasar_challenge_requires_refresh_or_reauthentication" });
  }
}
