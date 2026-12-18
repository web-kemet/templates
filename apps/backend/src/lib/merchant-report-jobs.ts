import { generateMerchantReport } from "./merchant-report-dispatch";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createHash, randomUUID } from "node:crypto";
import { reportRange } from "@bubbles/reporting";
import { reportQuery, REPORT_MAX_BYTES } from "./merchant-reports";
const dbFor = (s: MedusaContainer) =>
  s.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
export function reportActor(value: unknown) {
  if (typeof value !== "string" || !/^user_[A-Za-z0-9]+$/.test(value))
    throw Error("Merchant required");
  return value;
}
function jobId(value: string) {
  if (!/^rpt_[a-f0-9]{32}$/.test(value)) throw Error("Report unavailable");
  return value;
}
const columns = [
  "id",
  "state",
  "filters",
  "created_at",
  "expires_at",
  "started_at",
  "finished_at",
  "snapshot_at",
  "row_count",
];
async function owned(db: Knex, actor: string, id: string) {
  reportActor(actor);
  jobId(id);
  const row = await db("merchant_report_job")
    .where({ id, actor_id: actor })
    .select(columns)
    .first();
  if (!row) throw Error("Report unavailable");
  return row;
}
export async function queueReport(
  scope: MedusaContainer,
  actor: string,
  raw: Record<string, unknown>,
) {
  reportActor(actor);
  const query = reportQuery(raw),
    db = dbFor(scope);
  return db.transaction(async (trx) => {
    await trx.raw("select pg_advisory_xact_lock(76124110)");
    const now = (await trx.raw("select clock_timestamp() as now")).rows[0]
      .now as Date;
    const range = reportRange(query, now.toISOString());
    // Pin relative presets when queued; worker delays must not move the requested date cohort.
    const filters = {
      format: query.format,
      dataset: query.dataset || "accounting",
      timezone: range.timezone,
      preset: range.from ? "custom" : "all",
      ...(range.from ? { from: range.from, to: range.to } : {}),
    };
    const n = await trx("merchant_report_audit")
      .where({ event: "queued" })
      .where(
        "created_at",
        ">",
        trx.raw("clock_timestamp()-interval '24 hours'"),
      )
      .count("* as n")
      .first();
    if (
      Number(n?.n) >= 10 ||
      (await trx("merchant_report_job")
        .whereIn("state", ["queued", "running"])
        .first())
    )
      throw Error("Report budget or active job");
    const id = "rpt_" + randomUUID().replace(/-/g, "");
    await trx("merchant_report_job").insert({
      id,
      actor_id: actor,
      state: "queued",
      filters,
    });
    await trx("merchant_report_audit").insert({
      job_id: id,
      actor_id: actor,
      event: "queued",
    });
    return { id };
  });
}
export async function listReportJobs(scope: MedusaContainer, actor: string) {
  reportActor(actor);
  return dbFor(scope)("merchant_report_job")
    .where({ actor_id: actor })
    .select(columns)
    .orderBy("created_at", "desc")
    .orderBy("id")
    .limit(20);
}
export async function readReportJob(
  scope: MedusaContainer,
  actor: string,
  id: string,
) {
  const row = await owned(dbFor(scope), actor, id);
  return Object.fromEntries(columns.map((key) => [key, row[key]]));
}
export async function cancelReportJob(
  scope: MedusaContainer,
  actor: string,
  id: string,
) {
  const db = dbFor(scope);
  await owned(db, actor, id);
  await db.transaction(async (trx) => {
    const r = await trx("merchant_report_job")
      .where({ id, actor_id: actor })
      .forUpdate()
      .first();
    if (r.state !== "queued")
      throw Error("Only queued reports can be canceled");
    await trx("merchant_report_job")
      .where({ id })
      .update({ state: "canceled", finished_at: trx.fn.now() });
    await trx("merchant_report_audit").insert({
      job_id: id,
      actor_id: actor,
      event: "canceled",
    });
  });
}
export async function downloadReportJob(
  scope: MedusaContainer,
  actor: string,
  id: string,
) {
  const db = dbFor(scope);
  reportActor(actor);
  jobId(id);
  return db.transaction(async (trx) => {
    await trx.raw("select pg_advisory_xact_lock(76124111)");
    const row = await trx("merchant_report_job")
      .where({ id, actor_id: actor, state: "complete" })
      .where("expires_at", ">", trx.raw("clock_timestamp()"))
      .forShare()
      .first();
    if (
      !row ||
      !Buffer.isBuffer(row.content) ||
      row.content.length > REPORT_MAX_BYTES ||
      createHash("sha256").update(row.content).digest("hex") !==
        row.content_hash
    )
      throw Error("Report unavailable");
    const downloads = await trx("merchant_report_audit")
      .where({ actor_id: actor, event: "download" })
      .where(
        "created_at",
        ">",
        trx.raw("clock_timestamp()-interval '24 hours'"),
      )
      .count("* as n")
      .first();
    if (Number(downloads?.n) >= 100) throw Error("Download budget");
    await trx("merchant_report_audit").insert({
      job_id: id,
      actor_id: actor,
      event: "download",
    });
    return {
      content: row.content as Buffer,
      format: row.filters.format as "csv" | "xlsx",
      dataset: row.filters.dataset || "accounting",
    };
  });
}
export async function expireReportJobs(scope: MedusaContainer) {
  const db = dbFor(scope);
  await db.transaction(async (trx) => {
    await trx.raw("select pg_advisory_xact_lock(76124110)");
    const rows = await trx("merchant_report_job")
      .whereIn("state", ["queued", "running", "complete"])
      .where(function () {
        this.where("expires_at", "<=", trx.raw("clock_timestamp()")).orWhere(
          function () {
            this.where({ state: "running" }).where(
              "started_at",
              "<",
              trx.raw("clock_timestamp()-interval '15 minutes'"),
            );
          },
        );
      })
      .forUpdate()
      .select(
        "id",
        "actor_id",
        trx.raw("expires_at<=clock_timestamp() as expired"),
      );
    for (const row of rows) {
      const expired = row.expired;
      await trx("merchant_report_job")
        .where({ id: row.id })
        .update({
          state: expired ? "expired" : "failed",
          content: null,
          claim: null,
          finished_at: trx.fn.now(),
        });
      await trx("merchant_report_audit").insert({
        job_id: row.id,
        actor_id: row.actor_id,
        event: expired ? "expired" : "abandoned",
      });
    }
  });
}
export async function processReportJob(scope: MedusaContainer) {
  const db = dbFor(scope);
  const job = await db.transaction(async (trx) => {
    const row = await trx("merchant_report_job")
      .where({ state: "queued" })
      .where("expires_at", ">", trx.raw("clock_timestamp()"))
      .orderBy("created_at")
      .forUpdate()
      .skipLocked()
      .first();
    if (!row) return null;
    const claim = randomUUID();
    await trx("merchant_report_job")
      .where({ id: row.id })
      .update({ state: "running", claim, started_at: trx.fn.now() });
    await trx("merchant_report_audit").insert({
      job_id: row.id,
      actor_id: row.actor_id,
      event: "started",
    });
    return { ...row, claim };
  });
  if (!job) return { state: "idle" };
  try {
    const result = await generateMerchantReport(
      scope,
      reportQuery(job.filters),
      true,
    );
    if (result.content.length > REPORT_MAX_BYTES)
      throw Error("Report too large");
    return await db.transaction(async (trx) => {
      const changed = await trx("merchant_report_job")
        .where({ id: job.id, state: "running", claim: job.claim })
        .where("expires_at", ">", trx.raw("clock_timestamp()"))
        .update({
          state: "complete",
          claim: null,
          content: result.content,
          content_hash: createHash("sha256")
            .update(result.content)
            .digest("hex"),
          row_count: result.count,
          snapshot_at: result.cutoff,
          finished_at: trx.fn.now(),
        });
      if (changed !== 1) return { state: "discarded" };
      await trx("merchant_report_audit").insert({
        job_id: job.id,
        actor_id: job.actor_id,
        event: "complete",
      });
      return { state: "complete" };
    });
  } catch {
    await db.transaction(async (trx) => {
      const changed = await trx("merchant_report_job")
        .where({ id: job.id, state: "running", claim: job.claim })
        .update({
          state: "failed",
          claim: null,
          content: null,
          finished_at: trx.fn.now(),
        });
      if (changed)
        await trx("merchant_report_audit").insert({
          job_id: job.id,
          actor_id: job.actor_id,
          event: "failed",
        });
    });
    return { state: "failed" };
  }
}
