import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  connectionOwner,
  confirmConnectionPassword,
} from "../../../../lib/payment-connection/access";
import { assertConnectionWriteRequest } from "../../../../lib/payment-connection/write-request";
import { admitConnectionStepup } from "../../../../lib/payment-connection/repository";
import {
  gatewayDraftIdentity,
  merchantGatewayCommand,
  readMerchantGatewayDraft,
  validateMerchantCredentials,
  writeMerchantGatewayDraft,
} from "../../../../lib/payment-connection/gateway-drafts";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    if (Object.keys(req.query).some((key) => key !== "environment"))
      throw Error();
    const { gateway, environment } = gatewayDraftIdentity(
      req.params.gateway,
      req.query.environment ?? "test",
    );
    return res.json(
      await readMerchantGatewayDraft(req.scope, gateway, environment),
    );
  } catch {
    return res
      .status(403)
      .json({ code: "gateway_setup_unavailable_or_forbidden" });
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
    const command = merchantGatewayCommand(req.body);
    const { gateway } = gatewayDraftIdentity(
      req.params.gateway,
      command.environment,
    );
    if (command.operation === "save")
      validateMerchantCredentials(
        gateway,
        command.environment,
        command.credentials,
      );
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(
      req,
      command.password,
      command.mfa_code,
    );
    return res.json(
      await writeMerchantGatewayDraft(req.scope, gateway, actor, command),
    );
  } catch {
    return res
      .status(409)
      .json({ code: "gateway_requires_reload_reauthentication_or_review" });
  }
}
