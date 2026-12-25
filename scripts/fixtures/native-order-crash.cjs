// Real subprocess termination probes, NOT full HTTP/provider/workflow crash acceptance.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { readFile, writeFile, rm } = require("node:fs/promises");
const { resolve } = require("node:path");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check) {
  const deadline = Date.now() + 35000;
  while (Date.now() < deadline) {
    if (await check()) return;
    await delay(30);
  }
  throw Error("Native crash probe timed out");
}
module.exports = async function crashProbe({
  db,
  reserve,
  create,
  input,
  counts,
}) {
  const descriptor = resolve(process.cwd(), "crash-input.json");
  const committed = resolve(process.cwd(), "crash-committed.json");
  let child, closed, holder;
  let workerLogs = "";
  let workerExit;

  const stop = async () => {
    if (child) {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch (e) {
        if (e.code !== "ESRCH") throw e;
      }
      await closed;
      child = null;
    }
  };
  const start = () => {
    child = spawn(
      process.execPath,
      [
        require.resolve("@medusajs/cli/cli.js"),
        "exec",
        "./native-order-crash-worker.cjs",
      ],
      {
        cwd: process.cwd(),
        env: process.env,
        stdio: ["ignore", "pipe", "pipe"],
        detached: true,
      },
    );
    workerLogs = "";
    workerExit = undefined;
    for (const s of [child.stdout, child.stderr])
      s.on(
        "data",
        (d) => (workerLogs = (workerLogs + d.toString()).slice(-12000)),
      );
    closed = new Promise((ok, fail) => {
      child.once("error", fail);
      child.once("close", (code, signal) => {
        workerExit = { code, signal };
        ok(workerExit);
      });
    });
  };
  try {
    await reserve("admission_real_crash", "cart_real_crash");
    const before = await counts();
    holder = await db.client.acquireConnection();
    await db.raw("select pg_advisory_lock(76124092)").connection(holder);
    await db.raw(`create function probe_order_crash_wait() returns trigger language plpgsql as $$ begin
   if exists(select 1 from "order" where id=NEW.order_id and metadata->>'probe_order_admission'='admission_real_crash') then perform pg_advisory_xact_lock(76124092); end if;
   return NEW;
  end $$; create trigger probe_order_crash_wait before insert on order_item for each row execute function probe_order_crash_wait();`);
    await writeFile(
      descriptor,
      JSON.stringify({
        mode: "uncommitted",
        input: {
          ...input(),
          metadata: { probe_order_admission: "admission_real_crash" },
        },
      }),
      { mode: 0o600 },
    );
    start();
    // A waiting advisory lock inside order_item insertion proves this is a live native
    // create AFTER parent-order insertion/admission binding, not a killed startup.
    await until(
      async () =>
        Number(
          (
            await db.raw(
              "select count(*) as n from pg_locks where locktype='advisory' and objid=76124092 and not granted",
            )
          ).rows[0].n,
        ) === 1,
    );
    await stop();
    // Killing the app does not cancel a backend already executing SQL immediately.
    // Release the artificial blocker, then observe rollback under the admission lock.
    await db.raw("select pg_advisory_unlock(76124092)").connection(holder);
    await db.client.releaseConnection(holder);
    holder = null;
    await until(
      async () =>
        Number(
          (
            await db.raw(
              "select count(*) as n from pg_locks where locktype='advisory' and objid=76124092 and not granted",
            )
          ).rows[0].n,
        ) === 0,
    );
    const row = await db.transaction(async (trx) => {
      await trx.raw("set local lock_timeout='5s'");
      return trx("probe_order_admission")
        .where({ id: "admission_real_crash" })
        .forUpdate()
        .first();
    });
    assert.equal(row.state, "authorized");
    assert.equal(row.order_id, null);
    assert.deepEqual(await counts(), before);
    await db.raw(
      "drop trigger probe_order_crash_wait on order_item; drop function probe_order_crash_wait();",
    );
    const retried = await create("admission_real_crash");
    assert.ok(retried.id);
    await reserve("admission_real_ack_loss", "cart_real_ack_loss");
    const beforeCommit = await counts();
    await writeFile(
      descriptor,
      JSON.stringify({
        mode: "committed",
        input: {
          ...input(),
          metadata: { probe_order_admission: "admission_real_ack_loss" },
        },
      }),
      { mode: 0o600 },
    );
    start();
    let observed;
    await until(async () => {
      try {
        observed = JSON.parse(await readFile(committed, "utf8"));
        return true;
      } catch (e) {
        if (e.code === "ENOENT" || e instanceof SyntaxError) return false;
        throw e;
      }
    });
    await stop();
    const bound = await db("probe_order_admission")
      .where({ id: "admission_real_ack_loss" })
      .first();
    assert.equal(bound.state, "bound");
    assert.equal(bound.order_id, observed.id);
    const afterCommit = await counts();
    assert.equal(afterCommit.order, beforeCommit.order + 1);
    // An application restart may READ the binding; never dispatch another create to recover.
    const replay = await db("order").where({ id: bound.order_id }).first();
    assert.equal(replay.id, observed.id);
    await assert.rejects(
      create("admission_real_ack_loss"),
      /Admission unavailable/,
    );
    assert.deepEqual(await counts(), afterCommit);
    return {
      real_native_process_killed_after_parent_insert_rolls_back: true,
      retry_after_observed_process_death_rollback_succeeds: true,
      real_process_death_after_commit_binding_survives: true,
      bound_order_lookup_without_recreation: true,
      duplicate_create_after_commit_rejects: true,
      production_accepted: false,
    };
  } catch (error) {
    // Never hide a worker startup/schema failure behind a polling timeout. This
    // fixture contains only disposable synthetic data, never deployment secrets.
    throw new Error(
      `${error.message}\nCrash worker exit: ${JSON.stringify(workerExit ?? "still running")}\n${workerLogs}`,
      { cause: error },
    );
  } finally {
    await stop();
    if (holder) {
      await db.raw("select pg_advisory_unlock(76124092)").connection(holder);
      await db.client.releaseConnection(holder);
    }
    await db.raw(
      "drop trigger if exists probe_order_crash_wait on order_item; drop function if exists probe_order_crash_wait();",
    );
    await rm(descriptor, { force: true });
    await rm(committed, { force: true });
  }
};
