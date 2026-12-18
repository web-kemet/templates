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
import { deliveryCommand } from "../../../../../lib/order-operations/policy";
import { confirmDelivery } from "../../../../../lib/order-operations/delivery";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req);
    const command = deliveryCommand(req.body);
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(
      req,
      command.password,
      command.mfa_code,
    );
    const result = await confirmDelivery(
      req.scope,
      actor,
      req.params.id,
      command,
    );
    return res.status(result.replay ? 200 : 202).json(result);
  } catch {
    return res.status(409).json({
      code: "delivery_requires_reload_reauthentication_or_order_review",
    });
  }
}
