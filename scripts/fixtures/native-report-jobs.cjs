// Only called by the guarded disposable native schema fixture. No live merchant/provider.
const assert = require("node:assert/strict");
module.exports = async function ({ container, db, orderId }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  const root = process.env.CHECKOUT_MERCHANT_MODULE_ROOT;
  const jobs = require(root + "/lib/merchant-report-jobs.js"),
    reports = require(root + "/lib/merchant-reports.js");
  const actor = "user_reportSynthetic",
    other = "user_reportOther";
  const first = await jobs.queueReport(container, actor, {
    format: "csv",
    timezone: "Europe/Istanbul",
    preset: "all",
  });
  await assert.rejects(jobs.queueReport(container, actor, { format: "csv" }));
  await assert.rejects(jobs.readReportJob(container, other, first.id));
  assert.equal((await jobs.listReportJobs(container, other)).length, 0);
  const attempts = await Promise.all([
    jobs.processReportJob(container),
    jobs.processReportJob(container),
  ]);
  assert.equal(attempts.filter((r) => r.state === "complete").length, 1);
  const status = await jobs.readReportJob(container, actor, first.id);
  assert.equal(status.state, "complete");
  assert.ok(status.row_count >= 2);
  assert.ok(status.snapshot_at);
  assert.ok(!("content" in status));
  const file = await jobs.downloadReportJob(container, actor, first.id);
  assert.equal(file.format, "csv");
  assert.ok(file.content.toString().includes(orderId));
  assert.ok(file.content.toString().includes("Europe/Istanbul"));
  const again = await jobs.downloadReportJob(container, actor, first.id);
  assert.deepEqual(again.content, file.content);
  await assert.rejects(jobs.downloadReportJob(container, other, first.id));
  // A completed file is a snapshot, not a regenerated query. Corruption fails closed.
  const original = await db("merchant_report_job")
    .where({ id: first.id })
    .first();
  await db("merchant_report_job")
    .where({ id: first.id })
    .update({ content: Buffer.from("corrupt") });
  await assert.rejects(jobs.downloadReportJob(container, actor, first.id));
  await db("merchant_report_job")
    .where({ id: first.id })
    .update({ content: original.content });
  const canceled = await jobs.queueReport(container, actor, { format: "xlsx" });
  await jobs.cancelReportJob(container, actor, canceled.id);
  assert.equal(
    (await jobs.readReportJob(container, actor, canceled.id)).state,
    "canceled",
  );
  assert.equal((await jobs.processReportJob(container)).state, "idle");
  const movement = await jobs.queueReport(container, actor, {
    format: "xlsx",
    dataset: "movements",
    preset: "all",
    timezone: "Europe/Istanbul",
  });
  assert.equal((await jobs.processReportJob(container)).state, "complete");
  const movementFile = await jobs.downloadReportJob(
    container,
    actor,
    movement.id,
  );
  assert.equal(movementFile.dataset, "movements");
  assert.equal(movementFile.format, "xlsx");
  assert.ok(movementFile.content.length > 0);
  assert.ok(
    (await jobs.readReportJob(container, actor, movement.id)).row_count > 0,
  );
  const generate = reports.generateAccountingReport;
  try {
    reports.generateAccountingReport = async () => {
      throw Error("Synthetic render failure");
    };
    const failed = await jobs.queueReport(container, actor, { format: "csv" });
    assert.equal((await jobs.processReportJob(container)).state, "failed");
    assert.equal(
      (await jobs.readReportJob(container, actor, failed.id)).state,
      "failed",
    );
    assert.equal((await jobs.processReportJob(container)).state, "idle");
    let release, started;
    const gate = new Promise((ok) => {
        release = ok;
      }),
      begun = new Promise((ok) => {
        started = ok;
      });
    reports.generateAccountingReport = async () => {
      started();
      await gate;
      return { content: Buffer.from("late"), count: 1, cutoff: new Date() };
    };
    const stale = await jobs.queueReport(container, actor, { format: "csv" });
    const inFlight = jobs.processReportJob(container);
    await begun;
    await db("merchant_report_job")
      .where({ id: stale.id })
      .update({
        started_at: db.raw("clock_timestamp()-interval '16 minutes'"),
      });
    await jobs.expireReportJobs(container);
    release();
    assert.equal((await inFlight).state, "discarded");
    assert.equal(
      (await jobs.readReportJob(container, actor, stale.id)).state,
      "failed",
    );
    await assert.rejects(jobs.downloadReportJob(container, actor, stale.id));
  } finally {
    reports.generateAccountingReport = generate;
  }
  const downloads = Number(
    (
      await db("merchant_report_audit")
        .where({ actor_id: actor, event: "download" })
        .count("* as n")
        .first()
    ).n,
  );
  await db("merchant_report_audit").insert(
    Array.from({ length: 100 - downloads }, () => ({
      job_id: first.id,
      actor_id: actor,
      event: "download",
    })),
  );
  await assert.rejects(jobs.downloadReportJob(container, actor, first.id));
  await db("merchant_report_job")
    .where({ id: first.id })
    .update({ expires_at: db.raw("clock_timestamp()-interval '1 second'") });
  await assert.rejects(jobs.downloadReportJob(container, actor, first.id));
  await jobs.expireReportJobs(container);
  const redacted = await db("merchant_report_job")
    .where({ id: first.id })
    .first();
  assert.equal(redacted.state, "expired");
  assert.equal(redacted.content, null);
  let used = Number(
    (
      await db("merchant_report_audit")
        .where({ event: "queued" })
        .count("* as n")
        .first()
    ).n,
  );
  for (; used < 10; used++) {
    const q = await jobs.queueReport(container, actor, { format: "csv" });
    await jobs.cancelReportJob(container, actor, q.id);
  }
  await assert.rejects(jobs.queueReport(container, actor, { format: "csv" }));
  await assert.rejects(jobs.queueReport(container, other, { format: "csv" }));
  await assert.rejects(db.raw("truncate merchant_report_audit"));
  await assert.rejects(
    db("merchant_report_audit")
      .where({ job_id: first.id })
      .update({ event: "tampered" }),
  );
  const { Migration20261209000100 } = require(
    root + "/modules/payment-ledger/migrations/Migration20261209000100.js",
  );
  const migration = new Migration20261209000100();
  await migration.down();
  for (const sql of migration.getQueries()) await assert.rejects(db.raw(sql));
  await require(root + "/jobs/merchant-report-export.js").default(container);
  console.log(
    "Native private report jobs PASS: real summary snapshot/render/owned download, stable bytes, concurrent claim, cancellation, failure/no retry, stale no-takeover/late discard, expiry/redaction, global quota, append-only audit and populated rollback refusal",
  );
};
