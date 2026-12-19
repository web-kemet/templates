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
import { returnRestockCommand } from "../../../../../lib/order-operations/policy";
import { restockReturn } from "../../../../../lib/order-operations/returns";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (Object.keys(req.query).length) throw Error("Unexpected query");
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req);
    const command = returnRestockCommand(req.body);
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(
      req,
      command.password,
      command.mfa_code,
    );
    const result = await restockReturn(
      req.scope,
      actor,
      req.params.id,
      req.body,
    );
    return res.status(result.replay ? 200 : 202).json(result);
  } catch {
    return res.status(409).json({
      code: "review_decision_requires_reload_reauthentication_or_order_review",
    });
  }
}
