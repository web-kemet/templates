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
import { orderOperationCommand } from "../../../../lib/order-operations/policy";
import { requestOrderOperation } from "../../../../lib/order-operations/service";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req);
    const command = orderOperationCommand(req.body);
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(
      req,
      command.password,
      command.mfa_code,
    );
    const result = await requestOrderOperation(
      req.scope,
      actor,
      req.params.id,
      command,
    );
    return res.status(result.replay ? 200 : 202).json(result);
  } catch {
    return res
      .status(409)
      .json({ code: "order_review_requires_reload_or_reauthentication" });
  }
}
