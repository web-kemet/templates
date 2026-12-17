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
import { refundReconciliationCommand } from "../../../../../lib/order-operations/policy";
import { reconcileOrderRefund } from "../../../../../lib/order-operations/refund";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req);
    const command = refundReconciliationCommand(req.body);
    await admitConnectionStepup(req.scope);
    await confirmConnectionPassword(req, command.password, command.mfa_code);
    const result = await reconcileOrderRefund(req.scope, req.params.id);
    return res.status(200).json(result);
  } catch {
    return res
      .status(409)
      .json({
        code: "refund_requires_reload_reauthentication_or_order_review",
      });
  }
}
