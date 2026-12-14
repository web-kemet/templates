import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ingestNowpaymentsNotification } from "../../../../lib/nowpayments-notifications";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store");
  // No activation through merchant UI. Must remain OFF until reconciliation ships.
  if (process.env.NOWPAYMENTS_IPN_INBOX_ENABLED !== "true")
    return res
      .status(503)
      .json({ message: "Crypto payment notifications disabled" });
  const secret = process.env.NOWPAYMENTS_IPN_SECRET;
  const accountHash = process.env.NOWPAYMENTS_ACCOUNT_HASH;
  if (
    !secret ||
    secret.trim().length < 32 ||
    !accountHash ||
    !/^[a-f0-9]{64}$/.test(accountHash)
  )
    return res
      .status(503)
      .json({ message: "Crypto payment notifications unavailable" });
  const result = await ingestNowpaymentsNotification(req.scope, {
    payload: req.body,
    signature: req.headers["x-nowpayments-sig"],
    secret,
    account_hash: accountHash,
  });
  return res.status(202).json(result);
}
