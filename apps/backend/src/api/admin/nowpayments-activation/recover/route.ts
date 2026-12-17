import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { assertConnectionWriteRequest } from "../../../../lib/payment-connection/write-request";
import {
  connectionOwner,
  confirmConnectionPassword,
} from "../../../../lib/payment-connection/access";
import { admitConnectionStepup } from "../../../../lib/payment-connection/repository";
import { recoverMerchantNowpayments } from "../../../../lib/payment-connection/nowpayments-recovery";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req);
    const b = req.body as Record<string, unknown>;
    if (
      !b ||
      Object.keys(b).sort().join() !==
        "attempt_id,confirmation,mfa_code,password,payment_id,revision" ||
      b.confirmation !== "verify_existing_payment_only" ||
      typeof b.attempt_id !== "string" ||
      typeof b.payment_id !== "string" ||
      typeof b.revision !== "string" ||
      typeof b.password !== "string" ||
      !b.password ||
      b.password.length > 128 ||
      typeof b.mfa_code !== "string" ||
      (b.mfa_code !== "" && !/^[0-9]{6,8}$/.test(b.mfa_code))
    )
      throw Error();
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(req, b.password, b.mfa_code);
    return res.json(
      await recoverMerchantNowpayments(req.scope, actor, {
        attempt_id: b.attempt_id,
        payment_id: b.payment_id,
        revision: b.revision,
      }),
    );
  } catch {
    return res
      .status(409)
      .json({
        code: "recovery_requires_reload_reauthentication_or_provider_review",
      });
  }
}
