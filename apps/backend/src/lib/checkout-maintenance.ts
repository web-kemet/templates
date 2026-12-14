import { recordedBarrierReleaseAllowed } from "./checkout-recovery-policy";
import { recordedNowpaymentsOrder } from "./nowpayments-completion";
import { randomUUID } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { checkoutHash, checkoutConflict } from "./checkout-coordination";
import { checkoutCartLane } from "./checkout-lane";
import { ledger } from "./payment-ledger";
const batch = 100;
function identity(actor: string, incident: string) {
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !/^[A-Za-z0-9][A-Za-z0-9._/-]{2,79}$/.test(incident)
  )
    checkoutConflict();
}
function retentionDays() {
  const v = process.env.CHECKOUT_BARRIER_RETENTION_DAYS;
  if (
    !v ||
    !/^[1-9][0-9]{0,4}$/.test(v) ||
    Number(v) > 36500 ||
    process.env.CHECKOUT_BARRIER_RETENTION_APPROVED !== "true"
  )
    throw Error("Explicit approved retention policy required");
  return Number(v);
}
async function recoverySnapshot(
  scope: MedusaContainer,
  cartId: string,
  actor: string,
  incident: string,
) {
  identity(actor, incident);
  const slot = checkoutCartLane(cartId);
  const service = ledger(scope);
  const checkouts = await service.listGatewayCheckouts(
    { cart_id: cartId },
    { take: 2, withDeleted: true },
  );
  const completions = await service.listGatewayCompletions(
    { cart_id: cartId },
    { take: 2, withDeleted: true },
  );
  const barriers = await service.listGatewayWriteBarriers(
    { slot },
    { take: 2, withDeleted: true },
  );
  const { data: links } = await scope
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({
      entity: "order_cart",
      fields: ["order_id"],
      filters: { cart_id: cartId },
    });
  const findings = {
    checkout_records: checkouts.length,
    completion_records: completions.length,
    occupied_barriers: barriers.length,
    native_order_links: Math.min(links.length, 2),
    completion_state:
      completions.length === 1 ? completions[0].state : "unknown",
    historical_deletion: [...checkouts, ...completions, ...barriers].some((r) =>
      Boolean(r.deleted_at),
    ),
  };
  const revision = checkoutHash([
    findings,
    checkouts.map((r) => [r.id, r.updated_at]),
    completions.map((r) => [r.id, r.updated_at]),
    barriers.map((r) => [r.id, r.updated_at]),
    links.map((l) => l.order_id).sort(),
  ]);
  let orderVerified = false;
  if (completions.length === 1 && completions[0].state === "finished")
    try {
      orderVerified =
        (await recordedNowpaymentsOrder(scope, cartId)).status === "order";
    } catch {}
  const allowed = recordedBarrierReleaseAllowed({
    checkoutCount: checkouts.length,
    completionCount: completions.length,
    barrierCount: barriers.length,
    linkCount: links.length,
    deleted: findings.historical_deletion,
    completionState: findings.completion_state,
    barrierState: barriers[0]?.state || "unknown",
    orderVerified,
    completionUpdated: completions[0]?.updated_at,
    barrierUpdated: barriers[0]?.updated_at,
  });
  return {
    slot,
    revision,
    findings,
    allowed,
    barrier: barriers[0],
    completion: completions[0],
    checkout: checkouts[0],
  };
}
export async function assessCheckoutRecovery(
  scope: MedusaContainer,
  cartId: string,
  actor: string,
  incident: string,
) {
  const snapshot = await recoverySnapshot(scope, cartId, actor, incident);
  await ledger(scope).createGatewayMaintenanceAudits({
    operation: "recovery_assessment",
    actor_id: actor,
    incident_reference: incident,
    subject_hash: snapshot.slot,
    revision_hash: snapshot.revision,
    affected_count: 0,
  });
  return {
    revision: snapshot.revision,
    findings: snapshot.findings,
    recorded_barrier_release_allowed: snapshot.allowed,
    automatic_recovery_allowed: false,
    workflow_retry_allowed: false,
    cart_unfreeze_allowed: false,
    next_action: snapshot.allowed
      ? "confirm_recorded_barrier_release"
      : "quiesce_and_reconcile",
  };
}
export async function releaseRecordedCompletionBarrier(
  scope: MedusaContainer,
  cartId: string,
  actor: string,
  incident: string,
  revision: string,
) {
  if (!/^[a-f0-9]{64}$/.test(revision)) checkoutConflict();
  const snap = await recoverySnapshot(scope, cartId, actor, incident);
  if (
    !snap.allowed ||
    snap.revision !== revision ||
    !snap.barrier ||
    !snap.completion ||
    !snap.checkout
  )
    checkoutConflict();
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    const completion = await trx("gateway_completion")
      .where({
        id: snap.completion.id,
        state: "finished",
        order_id: snap.completion.order_id,
        session_id: snap.completion.session_id,
        updated_at: snap.completion.updated_at,
      })
      .whereNull("deleted_at")
      .forUpdate()
      .first();
    const guard = await trx("gateway_checkout")
      .where({
        id: snap.checkout.id,
        state: "ready",
        session_id: snap.completion.session_id,
        updated_at: snap.checkout.updated_at,
      })
      .whereNull("deleted_at")
      .forUpdate()
      .first();
    if (!completion || !guard) checkoutConflict();
    const changed = await trx("gateway_write_barrier")
      .where({
        id: snap.barrier.id,
        slot: snap.slot,
        state: "uncertain",
        updated_at: snap.barrier.updated_at,
      })
      .whereNull("deleted_at")
      .update({ slot: null, state: "finished", updated_at: trx.fn.now() })
      .returning("id");
    if (changed.length !== 1) checkoutConflict();
    await trx("gateway_maintenance_audit").insert({
      id: `gma_${randomUUID().replace(/-/g, "")}`,
      operation: "recorded_barrier_release",
      actor_id: actor,
      incident_reference: incident,
      subject_hash: snap.slot,
      revision_hash: revision,
      affected_count: 1,
    });
    return {
      released: true,
      workflow_retried: false,
      cart_unfrozen: false,
      payment_changed: false,
    };
  });
}

/** Hard-delete only old FINISHED, unoccupied barrier rows; no financial records touched. */
export async function checkoutBarrierRetention(
  scope: MedusaContainer,
  actor: string,
  incident: string,
  apply?: { cutoff: string; revision: string },
) {
  identity(actor, incident);
  const days = retentionDays();
  const now = Date.now();
  const cutoff = apply
    ? new Date(apply.cutoff)
    : new Date(now - days * 86400000);
  if (
    !Number.isFinite(cutoff.getTime()) ||
    cutoff.getTime() > now - days * 86400000 ||
    cutoff.getTime() < now - days * 86400000 - 3600000 ||
    (apply && !/^[a-f0-9]{64}$/.test(apply.revision))
  )
    checkoutConflict();
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    const rows = await trx("gateway_write_barrier")
      .select("id", "updated_at")
      .where({ state: "finished" })
      .whereNull("slot")
      .where("updated_at", "<", cutoff)
      .orderBy("updated_at")
      .orderBy("id")
      .limit(batch)
      .forUpdate()
      .skipLocked();
    const revision = checkoutHash([
      cutoff.toISOString(),
      rows.map((r) => [r.id, new Date(r.updated_at).toISOString()]),
    ]);
    if (apply && apply.revision !== revision) checkoutConflict();
    let count = 0;
    if (apply && rows.length) {
      const removed = await trx("gateway_write_barrier")
        .whereIn(
          "id",
          rows.map((r) => r.id),
        )
        .where({ state: "finished" })
        .whereNull("slot")
        .where("updated_at", "<", cutoff)
        .delete()
        .returning("id");
      count = removed.length;
      if (count !== rows.length) checkoutConflict();
    }
    // Same DB transaction as deletion: failed audit insert rolls the delete back.
    await trx("gateway_maintenance_audit").insert({
      id: `gma_${randomUUID().replace(/-/g, "")}`,
      operation: apply ? "retention_apply" : "retention_plan",
      actor_id: actor,
      incident_reference: incident,
      subject_hash: checkoutHash("finished-unoccupied-barriers-only"),
      revision_hash: revision,
      affected_count: count,
    });
    return {
      applied: Boolean(apply),
      cutoff: cutoff.toISOString(),
      revision,
      selected_count: rows.length,
      deleted_count: count,
      batch_limit: batch,
      financial_records_deleted: false,
    };
  });
}
