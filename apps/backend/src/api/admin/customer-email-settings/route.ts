import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  connectionOwner,
  confirmConnectionPassword,
} from "../../../lib/payment-connection/access";
import { assertConnectionWriteRequest } from "../../../lib/payment-connection/write-request";
import {
  readCustomerEmailSettings,
  emailSettingsCommand,
  admitEmailSettingsStepup,
  changeCustomerEmailSettings,
} from "../../../lib/customer-email/provider-settings";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req, "email");
    return res.json(await readCustomerEmailSettings(req.scope));
  } catch {
    return res.status(403).json({ code: "email_settings_unavailable" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertConnectionWriteRequest(req.headers);
    const { user } = await connectionOwner(req, "email");
    const b = emailSettingsCommand(req.body);
    await admitEmailSettingsStepup(req.scope, user.id);
    const actor = await confirmConnectionPassword(
      req,
      b.password,
      b.mfa_code ?? "",
      "email",
    );
    return res.json(await changeCustomerEmailSettings(req.scope, actor, b));
  } catch {
    return res
      .status(409)
      .json({ code: "email_settings_reload_reauthenticate_or_review" });
  }
}
