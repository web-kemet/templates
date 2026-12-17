import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { assertConnectionWriteRequest } from "../../../lib/payment-connection/write-request";
import {
  connectionOwner,
  confirmConnectionPassword,
} from "../../../lib/payment-connection/access";
import { admitConnectionStepup } from "../../../lib/payment-connection/repository";
import {
  readNowpaymentsActivation,
  changeNowpaymentsActivation,
} from "../../../lib/payment-connection/nowpayments-activation";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    return res.json(await readNowpaymentsActivation(req.scope));
  } catch {
    return res.status(403).json({ code: "activation_unavailable" });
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
    const b = req.body as Record<string, unknown>;
    if (
      !b ||
      Object.keys(b).sort().join() !==
        "confirmation,mfa_code,operation,password,revision" ||
      typeof b.operation !== "string" ||
      !["enable", "start_drain", "finish_drain"].includes(b.operation) ||
      b.confirmation !== "isolated_staging_external_crypto" ||
      !Number.isSafeInteger(b.revision) ||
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
      await changeNowpaymentsActivation(
        req.scope,
        actor,
        b.revision as number,
        b.operation as "enable" | "start_drain" | "finish_drain",
      ),
    );
  } catch {
    return res
      .status(409)
      .json({
        code: "activation_requires_reload_reauthentication_or_obligation_review",
      });
  }
}
