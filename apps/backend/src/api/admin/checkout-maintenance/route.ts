import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { checkoutCoordinationReleaseAccepted } from "../../../lib/checkout-coordination";
import {
  assessCheckoutRecovery,
  checkoutBarrierRetention,
  releaseRecordedCompletionBarrier,
} from "../../../lib/checkout-maintenance";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  if (
    !checkoutCoordinationReleaseAccepted ||
    process.env.CHECKOUT_MAINTENANCE_ENABLED !== "true"
  )
    return res.status(503).json({ code: "maintenance_disabled" });
  const actor = req.auth_context?.actor_id;
  if (!actor) return res.status(401).json({ code: "staff_required" });
  const b = req.body as Record<string, unknown>;
  if (
    !b ||
    b.confirm !== true ||
    typeof b.incident_reference !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9._/-]{2,79}$/.test(b.incident_reference)
  )
    return res.status(400).json({ code: "confirmed_incident_required" });
  const keys = Object.keys(b).sort().join(",");
  try {
    if (
      b.operation === "assess_recovery" &&
      keys === "cart_id,confirm,incident_reference,operation" &&
      typeof b.cart_id === "string" &&
      /^cart_[A-Za-z0-9]+$/.test(b.cart_id)
    )
      return res.json(
        await assessCheckoutRecovery(
          req.scope,
          b.cart_id,
          actor,
          b.incident_reference,
        ),
      );
    if (
      b.operation === "release_recorded_barrier" &&
      keys === "cart_id,confirm,incident_reference,operation,revision" &&
      typeof b.cart_id === "string" &&
      /^cart_[A-Za-z0-9]+$/.test(b.cart_id) &&
      typeof b.revision === "string"
    )
      return res.json(
        await releaseRecordedCompletionBarrier(
          req.scope,
          b.cart_id,
          actor,
          b.incident_reference,
          b.revision,
        ),
      );
    if (
      b.operation === "plan_retention" &&
      keys === "confirm,incident_reference,operation"
    )
      return res.json(
        await checkoutBarrierRetention(req.scope, actor, b.incident_reference),
      );
    if (
      b.operation === "apply_retention" &&
      keys === "confirm,cutoff,incident_reference,operation,revision" &&
      typeof b.cutoff === "string" &&
      b.cutoff.length <= 30 &&
      typeof b.revision === "string"
    )
      return res.json(
        await checkoutBarrierRetention(req.scope, actor, b.incident_reference, {
          cutoff: b.cutoff,
          revision: b.revision,
        }),
      );
    return res.status(400).json({ code: "unsupported_maintenance_operation" });
  } catch {
    return res.status(409).json({ code: "maintenance_requires_review" });
  }
}
