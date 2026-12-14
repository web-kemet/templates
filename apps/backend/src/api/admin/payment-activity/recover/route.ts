import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { NowpaymentsClient } from "../../../../integrations/nowpayments/client";
import { recoverNowpaymentsInvoice } from "../../../../lib/nowpayments-recovery";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  if (process.env.NOWPAYMENTS_RECOVERY_ENABLED !== "true")
    return res.status(503).json({ message: "Crypto recovery disabled" });
  const actor = req.auth_context?.actor_id;
  if (!actor)
    return res.status(401).json({ message: "Staff authentication required" });
  const body = req.body as Record<string, unknown> | undefined;
  if (
    !body ||
    typeof body.attempt_id !== "string" ||
    typeof body.payment_id !== "string" ||
    typeof body.revision !== "string" ||
    body.confirm !== true
  )
    return res
      .status(400)
      .json({ message: "Confirmed recovery fields required" });
  const env = process.env;
  if (
    !env.REDIS_URL ||
    !env.NOWPAYMENTS_ACCOUNT_HASH ||
    !env.NOWPAYMENTS_API_KEY ||
    !env.NOWPAYMENTS_IPN_URL ||
    !env.NOWPAYMENTS_SUCCESS_URL ||
    !env.NOWPAYMENTS_CANCEL_URL
  )
    return res
      .status(503)
      .json({ message: "Crypto recovery configuration incomplete" });
  try {
    const client = new NowpaymentsClient({
      apiKey: env.NOWPAYMENTS_API_KEY,
      ipnCallbackUrl: env.NOWPAYMENTS_IPN_URL,
      successUrl: env.NOWPAYMENTS_SUCCESS_URL,
      cancelUrl: env.NOWPAYMENTS_CANCEL_URL,
    });
    return res.json(
      await recoverNowpaymentsInvoice(req.scope, client, {
        attempt_id: body.attempt_id,
        payment_id: body.payment_id,
        revision: body.revision,
        confirm: true,
        account_hash: env.NOWPAYMENTS_ACCOUNT_HASH,
        actor_id: actor,
      }),
    );
  } catch {
    // A provider/DB failure is not a successful recovery. Reload before retrying;
    // never return raw upstream messages or encourage a replacement invoice.
    return res.status(409).json({
      message:
        "Recovery not completed; reload and verify eligibility, age, revision and provider identity",
    });
  }
}
