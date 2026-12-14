import { checkoutCartLane } from "../../../lib/checkout-lane";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { checkoutCoordinationReleaseAccepted } from "../../../lib/checkout-coordination";
import { ledger } from "../../../lib/payment-ledger";
/** Admin-only bounded diagnostics. Occupied is NOT evidence of an orphan writer. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!checkoutCoordinationReleaseAccepted)
    return res.json({
      schema_version: 2,
      enabled: false,
      status: "disabled",
      barriers: [],
      has_more: false,
    });
  const cartId = req.query.cart_id;
  if (
    cartId !== undefined &&
    (typeof cartId !== "string" || !/^cart_[A-Za-z0-9]+$/.test(cartId))
  )
    return res.status(400).json({ code: "invalid_cart_filter" });
  try {
    const rows = await ledger(req.scope).listGatewayWriteBarriers(
      {
        state: ["active", "uncertain"],
        ...(typeof cartId === "string"
          ? { slot: checkoutCartLane(cartId) }
          : {}),
      },
      { take: 21, order: { created_at: "ASC", id: "ASC" }, withDeleted: true },
    );
    return res.json({
      schema_version: 2,
      enabled: true,
      status: rows.length ? "occupied" : "clear",
      has_more: rows.length > 20,
      barriers: rows.slice(0, 20).map((row) => ({
        id: row.id,
        state: row.state,
        created_at: row.created_at,
        updated_at: row.updated_at,
        deleted: Boolean(row.deleted_at),
      })),
    });
  } catch {
    return res.status(503).json({
      schema_version: 2,
      enabled: true,
      status: "unavailable",
      barriers: [],
      has_more: false,
    });
  }
}
