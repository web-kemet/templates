import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { merchantEmail } from "../email-address";
import {
  maskEmail,
  monitoringConfiguration,
  parseEvents,
  suppressing,
} from "./policy";
export const monitoringDb = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
export async function recordEvents(
  db: Knex,
  events: ReturnType<typeof parseEvents>,
) {
  await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout = '5s'; set local statement_timeout = '8s'",
    );
    for (const event of [...events].sort((a, b) => a.id.localeCompare(b.id))) {
      await trx("email_delivery_event").insert(event).onConflict("id").ignore();
    }
    // Deterministic recipient order prevents opposite batch orders deadlocking.
    const adverse = events
      .filter((e) => suppressing.has(e.kind))
      .sort(
        (a, b) =>
          a.email.localeCompare(b.email) ||
          a.occurred_at.getTime() - b.occurred_at.getTime(),
      );
    for (const event of adverse) {
      await trx("email_recipient_suppression")
        .insert({
          email: event.email,
          kind: event.kind,
          occurred_at: event.occurred_at,
        })
        .onConflict("email")
        .merge({ kind: event.kind, occurred_at: event.occurred_at })
        .whereRaw(
          "email_recipient_suppression.occurred_at <= excluded.occurred_at",
        );
    }
  });
}
/** Fail closed on missing scope/schema/database when monitoring is enabled. No bypass for auth mail. */
export async function assertRecipientAllowed(
  scope: MedusaContainer | undefined,
  to: string,
) {
  if (!monitoringConfiguration()) return;
  if (!scope) throw Error("Email delivery unavailable");
  const row = await monitoringDb(scope)("email_recipient_suppression")
    .where({ email: merchantEmail(to) })
    .first()
    .timeout(5000, { cancel: true });
  if (row) throw Error("Email delivery unavailable");
}
export async function readMonitoring(scope: MedusaContainer) {
  if (!monitoringConfiguration())
    return {
      enabled: false,
      events: [],
      suppressions: [],
      suppressed_count: 0,
    };
  const db = monitoringDb(scope);
  const [events, suppressions, count] = await Promise.all([
    db("email_delivery_event")
      .select("id", "email", "kind", "occurred_at", "received_at")
      .orderBy("received_at", "desc")
      .orderBy("id")
      .limit(50),
    db("email_recipient_suppression")
      .select("email", "kind", "occurred_at")
      .orderBy("occurred_at", "desc")
      .orderBy("email")
      .limit(50),
    db("email_recipient_suppression").count("* as total").first(),
  ]);
  const redact = (r: any) => ({ ...r, email: maskEmail(r.email) });
  return {
    enabled: true,
    events: events.map(redact),
    suppressions: suppressions.map(redact),
    suppressed_count: Number(count?.total || 0),
  };
}
