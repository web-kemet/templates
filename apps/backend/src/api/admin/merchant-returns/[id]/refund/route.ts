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
import { partialRefundCommand } from "../../../../../lib/order-operations/policy";
import {
  admitPartialRefund,
  executePartialRefund,
  partialRefundState,
} from "../../../../../lib/order-operations/partial-refund";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (Object.keys(req.query).length) throw Error("Unexpected query");
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req);
    const command = partialRefundCommand(req.body);
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(
      req,
      command.password,
      command.mfa_code,
    );
    const result = await admitPartialRefund(
      req.scope,
      actor,
      req.params.id,
      req.body,
    );
    if (!result.replay) await executePartialRefund(req.scope, result.id);
    return res
      .status(result.replay ? 200 : 202)
      .json({
        ...(await partialRefundState(req.scope, result.id)),
        replay: result.replay,
      });
  } catch {
    return res.status(409).json({
      code: "partial_refund_requires_reload_reauthentication_or_review",
    });
  }
}
