import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  connectionOwner,
  confirmConnectionPassword,
} from "../../../../../lib/payment-connection/access";
import { assertConnectionWriteRequest } from "../../../../../lib/payment-connection/write-request";
import { admitConnectionStepup } from "../../../../../lib/payment-connection/repository";
import { gatewayDraftIdentity } from "../../../../../lib/payment-connection/gateway-drafts";
import {
  accountCheckCommand,
  readAccountCheck,
} from "../../../../../lib/payment-connection/account-check";
import { verifyMerchantGateway } from "../../../../../lib/payment-connection/merchant-probe";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    if (Object.keys(req.query).some((k) => k !== "environment")) throw Error();
    const { gateway, environment } = gatewayDraftIdentity(
      req.params.gateway,
      req.query.environment ?? "test",
    );
    return res.json(await readAccountCheck(req.scope, gateway, environment));
  } catch {
    return res
      .status(403)
      .json({ code: "account_check_unavailable_or_forbidden" });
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
    if (process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED !== "true")
      throw Error();
    const b = accountCheckCommand(req.body);
    const { gateway, environment } = gatewayDraftIdentity(
      req.params.gateway,
      b.environment,
    );
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(req, b.password, b.mfa_code);
    await verifyMerchantGateway(
      req.scope,
      gateway,
      actor,
      b.draft_revision,
      process.env,
      fetch,
      environment,
    );
    return res.json(await readAccountCheck(req.scope, gateway, environment));
  } catch {
    return res
      .status(409)
      .json({ code: "account_check_reload_reauthenticate_or_review" });
  }
}
