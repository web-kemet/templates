import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { checkoutCoordinationReleaseAccepted } from "../../../lib/checkout-coordination";
import { ledger } from "../../../lib/payment-ledger";
/** Medusa admin-authenticated diagnostics only; no takeover/delete/unlock operation. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!checkoutCoordinationReleaseAccepted)
    return res.json({ enabled: false, status: "disabled", barrier: null });
  try {
    const rows = await ledger(req.scope).listGatewayWriteBarriers(
      { slot: "store-write-v1" },
      { take: 2 },
    );
    if (rows.length > 1)
      return res
        .status(503)
        .json({ enabled: true, status: "unavailable", barrier: null });
    const row = rows[0];
    return res.json({
      enabled: true,
      status: row ? "occupied" : "clear",
      barrier: row
        ? {
            id: row.id,
            state: row.state,
            created_at: row.created_at,
            updated_at: row.updated_at,
          }
        : null,
    });
  } catch {
    return res
      .status(503)
      .json({ enabled: true, status: "unavailable", barrier: null });
  }
}
