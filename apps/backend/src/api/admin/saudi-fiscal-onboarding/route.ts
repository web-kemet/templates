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
  fiscalOnboardingCommand,
  readMerchantFiscalOnboarding,
  executeMerchantFiscalOnboarding,
} from "../../../lib/fiscal/merchant-onboarding";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req, "fiscal");
    if (Object.keys(req.query).length) throw Error();
    return res.json(await readMerchantFiscalOnboarding(req.scope));
  } catch {
    return res
      .status(403)
      .json({ code: "fiscal_setup_unavailable_or_forbidden" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req, "fiscal");
    const command = fiscalOnboardingCommand(req.body);
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(
      req,
      command.password,
      command.mfa_code,
      "fiscal",
    );
    return res.json(
      await executeMerchantFiscalOnboarding(req.scope, actor, command),
    );
  } catch {
    return res
      .status(409)
      .json({ code: "fiscal_setup_reload_reauthenticate_or_review" });
  }
}
