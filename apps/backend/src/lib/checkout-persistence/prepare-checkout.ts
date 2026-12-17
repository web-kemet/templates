import { completePreparedAdmission } from "./complete-prepared-admission";
import { randomUUID } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { reserveCapturedNativeOrderAdmission } from "./reserve-admission";
import { materializeAdmissionOrder } from "./materialize-order";
import { reserveAdmissionInventory } from "./reserve-inventory";

/**
 * Internal admission + durable preparation intent in the SAME caller transaction.
 * Warehouse is trusted server policy, never an HTTP field. Shopper authorization is
 * still required before this entry point can be routed. No provider side effects.
 */
export async function reserveQueuedNativeOrderAdmission(
  trx: Knex.Transaction,
  context: Parameters<typeof reserveCapturedNativeOrderAdmission>[1],
  evidence: Parameters<typeof reserveCapturedNativeOrderAdmission>[2],
  locationId: string,
) {
  if (!/^sloc_[A-Za-z0-9]+$/.test(locationId))
    throw Error("Invalid preparation location");
  const result = await reserveCapturedNativeOrderAdmission(
    trx,
    context,
    evidence,
  );
  await trx("gateway_checkout_preparation").insert({
    admission_id: result.id,
    location_id: locationId,
  });
  return result;
}

/**
 * One-job durable worker tick. Source-unrouted and unscheduled until checkout
 * activation is accepted. Native create may commit before a worker dies; immutable
 * binding reconciles that window. Inventory, native accounting, internal stage facts and
 * cart completion commit together. Prepared is retained as the immutable inventory-stage name.
 * Lease expiry never cancels/deletes a committed order or releases settled stock.
 */
export async function runCheckoutPreparation(scope: MedusaContainer) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const leaseToken = randomUUID();
  const job = await db.transaction(async (trx) => {
    // Only bounded READ COMMITTED ticks; a dead worker's lease is reclaimed by DB time.
    await trx.raw(
      "set local lock_timeout='5s'; set local statement_timeout='15s'",
    );
    const row = await trx("gateway_checkout_preparation")
      .whereIn("state", ["queued", "retry", "running"])
      .where("available_at", "<=", trx.raw("clock_timestamp()"))
      .andWhere(function () {
        this.whereNull("lease_until").orWhere(
          "lease_until",
          "<=",
          trx.raw("clock_timestamp()"),
        );
      })
      .orderBy("created_at")
      .orderBy("admission_id")
      .forUpdate()
      .skipLocked()
      .first();
    if (!row) return null;
    if (row.attempts >= 8) {
      await trx("gateway_checkout_preparation")
        .where({ admission_id: row.admission_id })
        .update({
          state: "review",
          lease_token: null,
          lease_until: null,
          failure_code: "retry_exhausted",
          updated_at: trx.raw("clock_timestamp()"),
        });
      return { ...row, exhausted: true };
    }
    await trx("gateway_checkout_preparation")
      .where({ admission_id: row.admission_id })
      .update({
        state: "running",
        attempts: row.attempts + 1,
        lease_token: leaseToken,
        lease_until: trx.raw("clock_timestamp()+interval '2 minutes'"),
        updated_at: trx.raw("clock_timestamp()"),
      });
    return { ...row, attempts: row.attempts + 1, exhausted: false };
  });
  if (!job) return { phase: "idle" as const };
  if (job.exhausted)
    return { phase: "review" as const, admission_id: job.admission_id };
  try {
    const order = await materializeAdmissionOrder(scope, job.admission_id);
    return await db.transaction(async (trx) => {
      await trx.raw(
        "set local lock_timeout='5s'; set local statement_timeout='30s'",
      );
      const owned = await trx("gateway_checkout_preparation")
        .where({
          admission_id: job.admission_id,
          state: "running",
          lease_token: leaseToken,
        })
        .where("lease_until", ">", trx.raw("clock_timestamp()"))
        .forUpdate()
        .first();
      if (!owned)
        return { phase: "lease_lost" as const, admission_id: job.admission_id };
      await reserveAdmissionInventory(trx, job.admission_id, job.location_id);
      // Internal inventory stage fact; native accounting below remains in this transaction.
      // No public order.placed event, email, provider operation or fulfillment dispatch.
      await trx("gateway_checkout_stage_event").insert({
        admission_id: job.admission_id,
        order_id: order.order_id,
        type: "gateway.order.inventory_reserved.v1",
      });
      const changed = await trx("gateway_checkout_preparation")
        .where({
          admission_id: job.admission_id,
          state: "running",
          lease_token: leaseToken,
        })
        .where("lease_until", ">", trx.raw("clock_timestamp()"))
        .update({
          state: "prepared",
          lease_token: null,
          lease_until: null,
          failure_code: null,
          updated_at: trx.raw("clock_timestamp()"),
        });
      if (changed !== 1) throw Error("Checkout preparation lease expired");
      const accounted = await completePreparedAdmission(trx, job.admission_id);
      const deadline = await trx.raw(
        "select clock_timestamp() < ?::timestamptz as live",
        [owned.lease_until],
      );
      if (deadline.rows[0]?.live !== true)
        throw Error("Checkout accounting lease expired");
      return accounted;
    });
  } catch {
    // Deliberately do not persist exception text, provider responses, credentials or PII.
    // If this acknowledgement fails, the committed lease itself is the recovery record.
    const exhausted = job.attempts >= 8;
    const changed = await db("gateway_checkout_preparation")
      .where({
        admission_id: job.admission_id,
        state: "running",
        lease_token: leaseToken,
      })
      .where("lease_until", ">", db.raw("clock_timestamp()"))
      .update({
        state: exhausted ? "review" : "retry",
        lease_token: null,
        lease_until: null,
        failure_code: exhausted ? "retry_exhausted" : "preparation_failed",
        available_at: db.raw("clock_timestamp()+interval '30 seconds'"),
        updated_at: db.raw("clock_timestamp()"),
      });
    return {
      phase: changed
        ? exhausted
          ? ("review" as const)
          : ("retry" as const)
        : ("lease_lost" as const),
      admission_id: job.admission_id,
    };
  }
}
