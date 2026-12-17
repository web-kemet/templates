import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { lockAdmissionConnectionVersion } from "./connection-version";
/** Obligation-aware drain primitive; merchant staging HTTP requires owner step-up. */
export async function changeInvoiceDrain(
  scope: MedusaContainer,
  actorId: string,
  expectedRevision: number,
  operation: "start" | "finish",
  installationId: string,
) {
  if (
    !/^user_[A-Za-z0-9]+$/.test(actorId) ||
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 1 ||
    expectedRevision >= 2147483647 ||
    !["start", "finish"].includes(operation)
  )
    throw Error("Invalid invoice drain command");
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    const row = await trx("gateway_connection")
      .where({ id: "nowpayments" })
      .forUpdate()
      .first();
    if (
      !row ||
      row.deleted_at ||
      row.revision !== expectedRevision ||
      row.state !== (operation === "start" ? "enabled" : "draining")
    )
      throw Error("Invoice drain conflict");
    if (operation === "start")
      await lockAdmissionConnectionVersion(trx, installationId);
    else {
      const credential = await trx("gateway_credential_version")
        .where({
          id: row.credential_version_id,
          installation_id: installationId,
        })
        .first();
      if (
        !credential ||
        !(await trx("gateway_invoice_drain_audit")
          .where({
            operation: "drain_started",
            revision: row.revision,
            credential_version_id: row.credential_version_id,
          })
          .first())
      )
        throw Error("Invoice drain conflict");
      // Fail closed: expired/failed/uncertain provider obligations require future manual
      // reconciliation. Only durably accounted settlements are auto-drainable today.
      const outstanding = await trx("gateway_invoice_configuration as i")
        .where({
          "i.installation_id": installationId,
          "i.credential_version_id": row.credential_version_id,
        })
        .whereNotExists(function () {
          this.select(db.raw("1"))
            .from("gateway_order_admission as j")
            .join("gateway_admission_accounting as a", "a.admission_id", "j.id")
            .whereRaw("j.session_id=i.session_id");
        })
        .first();
      if (outstanding) throw Error("Invoice drain has unresolved obligations");
    }
    const revision = row.revision + 1,
      state = operation === "start" ? "draining" : "disabled";
    await trx("gateway_connection")
      .where({ id: "nowpayments", revision: row.revision })
      .update({ revision, state, updated_at: trx.raw("clock_timestamp()") });
    await trx("gateway_invoice_drain_audit").insert({
      actor_id: actorId,
      operation: operation === "start" ? "drain_started" : "drain_finished",
      revision,
      credential_version_id: row.credential_version_id,
    });
    return { state, revision };
  });
}
