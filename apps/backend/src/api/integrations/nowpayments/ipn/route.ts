import {
  merchantNowpaymentsInstalled,
  nowpaymentsPinnedCredentials,
} from "../../../../lib/payment-connection/nowpayments-activation";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ingestNowpaymentsNotification } from "../../../../lib/nowpayments-notifications";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (merchantNowpaymentsInstalled()) {
    try {
      const body = req.body as Record<string, unknown>;
      if (
        typeof body?.order_id !== "string" ||
        !/^np_[a-f0-9]{64}$/.test(body.order_id)
      )
        throw Error();
      const attempt = await req.scope
        .resolve<Knex>(
          ContainerRegistrationKeys.PG_CONNECTION,
        )("gateway_attempt")
        .where({ reference: body.order_id, provider: "nowpayments" })
        .whereNull("deleted_at")
        .first();
      if (!attempt) throw Error();
      const pin = await nowpaymentsPinnedCredentials(
        req.scope,
        attempt.session_id,
      );
      const result = await ingestNowpaymentsNotification(req.scope, {
        payload: body,
        signature: req.headers["x-nowpayments-sig"],
        secret: pin.ipnSecret,
        account_hash: pin.options.accountHash,
      });
      return res.status(202).json(result);
    } catch {
      return res
        .status(409)
        .json({ code: "notification_requires_verification_or_review" });
    }
  }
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
