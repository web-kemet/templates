import type {
  MedusaRequest,
  MedusaResponse,
  MedusaNextFunction,
} from "@medusajs/framework/http";
/** Keep staff recovery on the staff-bound, rate-limited, session-invalidating path. Customers unchanged. */
export async function merchantNativeResetGuard(
  _req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  if (
    process.env.MERCHANT_AUTH_SECURITY_ENABLED !== "true" &&
    process.env.AUTH_RATE_LIMIT_ENABLED !== "true"
  )
    return next();
  res.setHeader("Cache-Control", "private, no-store");
  return res.status(404).json({ code: "use_merchant_recovery" });
}
