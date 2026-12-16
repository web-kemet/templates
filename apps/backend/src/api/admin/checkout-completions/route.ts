import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { checkoutCoordinationReleaseAccepted } from "../../../lib/checkout-coordination";
import { checkoutCartLane } from "../../../lib/checkout-lane";
import { ledger } from "../../../lib/payment-ledger";
/** Bounded admin-only local evidence. No provider fetch, retry, adoption or unlock. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  const offset = req.query.offset ?? "0",
    cartId = req.query.cart_id;
  if (
    typeof offset !== "string" ||
    !/^[0-9]{1,6}$/.test(offset) ||
    Number(offset) > 100000 ||
    (cartId !== undefined &&
      (typeof cartId !== "string" || !/^cart_[A-Za-z0-9]+$/.test(cartId)))
  )
    return res.status(400).json({ code: "invalid_filter" });
  const empty = {
    schema_version: 1,
    read_only: true,
    enabled: checkoutCoordinationReleaseAccepted,
    completions: [],
    has_more: false,
  };
  if (!checkoutCoordinationReleaseAccepted) return res.json(empty);
  try {
    const service = ledger(req.scope);
    const rows = await service.listGatewayCompletions(
      typeof cartId === "string" ? { cart_id: cartId } : {},
      {
        take: 21,
        skip: Number(offset),
        order: { created_at: "DESC", id: "DESC" },
        withDeleted: true,
      },
    );
    const shown = rows.slice(0, 20);
    const slots = shown.map((row) => checkoutCartLane(row.cart_id));
    const barriers = slots.length
      ? await service.listGatewayWriteBarriers(
          { slot: slots },
          { take: 21, withDeleted: true },
        )
      : [];
    return res.json({
      ...empty,
      has_more: rows.length > 20,
      completions: shown.map((row) => ({
        id: row.id,
        cart_id: row.cart_id,
        state: ["completing", "finished", "needs_review"].includes(row.state)
          ? row.state
          : "unknown",
        session_id: row.session_id,
        order_recorded: Boolean(row.order_id),
        workflow_recorded: Boolean(row.workflow_id),
        created_at: row.created_at,
        updated_at: row.updated_at,
        deleted: Boolean(row.deleted_at),
        barrier_occupied: barriers.some(
          (b) => b.slot === checkoutCartLane(row.cart_id),
        ),
      })),
    });
  } catch {
    return res.status(503).json({ ...empty, code: "diagnostics_unavailable" });
  }
}
