import type {
  MedusaRequest,
  MedusaResponse,
  MedusaNextFunction,
} from "@medusajs/framework/http";
/** Private custom-route responses regardless of feature flags. Native pre-auth refusals also need the shipped edge policy. */
export function privateHttp(
  _req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  next();
}

/** The application exposes owned/redacted history, not native ID-as-capability order retrieval or transfers. */
export function closedRawOrder(req: MedusaRequest, res: MedusaResponse) {
  privateHttp(req, res, () => {});
  return res.status(404).json({ code: "order_unavailable" });
}

/** One operator-provisioned merchant, not native staff/invitation management. */
export function closedMerchantAdministration(
  req: MedusaRequest,
  res: MedusaResponse,
) {
  privateHttp(req, res, () => {});
  return res.status(404).json({ code: "unavailable" });
}
