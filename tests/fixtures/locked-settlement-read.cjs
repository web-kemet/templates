// Called ONLY with the disposable PostgreSQL client and synthetic provider-read factory.
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const hash = (v) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
module.exports = async function ({ db, lock, context, mint }) {
  const evidence = (await mint()).evidence;
  assert.ok(evidence);
  const validate = (c = context, e = evidence) =>
    db.transaction(async (trx) => {
      await trx.raw("set local lock_timeout='500ms'");
      await lock(trx, c, e);
    });
  await validate();
  await assert.rejects(
    validate(context, JSON.parse(JSON.stringify(evidence))),
    /not an internal fresh read/,
  );
  await assert.rejects(
    validate(context, { ...evidence }),
    /not an internal fresh read/,
  );
  await assert.rejects(lock(db, context, evidence), /unavailable or changed/);
  for (const change of [
    { cart_id: "cart_other" },
    { session_id: "payses_other" },
    { provider_id: "pp_nowpayments_other" },
    { quote_hash: "0".repeat(64) },
    { snapshot_hash: "0".repeat(64) },
    { pricing_snapshot_hash: "0".repeat(64) },
    { account_hash: "0".repeat(64) },
    { amount: "10.01" },
    { currency: "sar" },
  ])
    await assert.rejects(
      validate({ ...context, ...change }),
      /unavailable or changed/,
    );
  for (const mutate of [
    (trx) =>
      trx("gateway_checkout")
        .where({ cart_id: context.cart_id })
        .update({ state: "needs_review" }),
    (trx) =>
      trx("gateway_checkout")
        .where({ cart_id: context.cart_id })
        .update({ deleted_at: trx.fn.now() }),
    (trx) =>
      trx("gateway_attempt")
        .where({ id: evidence.settlement.attempt_id })
        .update({ state: "needs_review" }),
    (trx) =>
      trx("gateway_attempt")
        .where({ id: evidence.settlement.attempt_id })
        .update({ invoice_id: "9999" }),
    (trx) =>
      trx("gateway_payment_binding")
        .where({ attempt_id: evidence.settlement.attempt_id })
        .update({ payment_id: "2002" }),
    (trx) =>
      trx("gateway_payment_binding")
        .where({ attempt_id: evidence.settlement.attempt_id })
        .update({ deleted_at: trx.fn.now() }),
    (trx) =>
      trx("gateway_payment_binding").insert({
        id: "gpb_softdeleted_second",
        payment_key: hash(["nowpayments", context.account_hash, "2004"]),
        attempt_id: evidence.settlement.attempt_id,
        payment_id: "2004",
        account_hash: context.account_hash,
        deleted_at: trx.fn.now(),
      }),
    (trx) =>
      trx("gateway_payment_binding").insert({
        id: "gpb_second",
        payment_key: hash(["nowpayments", context.account_hash, "2002"]),
        attempt_id: evidence.settlement.attempt_id,
        payment_id: "2002",
        account_hash: context.account_hash,
      }),
  ])
    await assert.rejects(
      db.transaction(async (trx) => {
        await mutate(trx);
        await lock(trx, context, evidence);
      }),
      /unavailable or changed/,
    );
  // Evidence expiry uses the database clock after locks, not a caller-supplied "now".
  for (const skew of [-31000, 2000]) {
    const original = Date.now;
    let altered;
    try {
      Date.now = () => original() + skew;
      altered = (await mint()).evidence;
    } finally {
      Date.now = original;
    }
    assert.ok(altered);
    await assert.rejects(validate(context, altered), /unavailable or changed/);
  }
  const current = (await mint()).evidence;
  const original = await db("gateway_attempt")
    .where({ id: current.settlement.attempt_id })
    .first();
  const sessionKey = hash(["nowpayments", "payses_unrelated"]);
  const otherId = `gat_${sessionKey}`;
  await db("gateway_attempt").insert({
    ...original,
    id: otherId,
    session_id: "payses_unrelated",
    session_key: sessionKey,
    reference: `np_${sessionKey}`,
    invoice_id: "1002",
    invoice_key: null,
  });
  const second = {
    id: "gpb_unrelated",
    payment_key: hash(["nowpayments", context.account_hash, "2003"]),
    attempt_id: otherId,
    payment_id: "2003",
    account_hash: context.account_hash,
  };
  const holder = await db.transaction();
  try {
    await lock(holder, context, current);
    for (const change of [
      (trx) =>
        trx("gateway_connection")
          .where({ id: "nowpayments" })
          .update({ state: "disabled" }),
      (trx) =>
        trx("gateway_checkout")
          .where({ cart_id: context.cart_id })
          .update({ state: "needs_review" }),
      (trx) =>
        trx("gateway_attempt")
          .where({ id: current.settlement.attempt_id })
          .update({ state: "needs_review" }),
      // A different attempt avoids conflating this proof with the locked parent's FK lock.
      (trx) => trx("gateway_payment_binding").insert(second),
    ])
      await assert.rejects(
        db.transaction(async (trx) => {
          await trx.raw("set local lock_timeout='100ms'");
          await change(trx);
        }),
        (error) => error.code === "55P03",
      );
    await holder.commit();
  } finally {
    if (!holder.isCompleted()) await holder.rollback();
  }
  await db("gateway_payment_binding").insert(second); // table lock released on commit
  await db("gateway_payment_binding").where({ id: second.id }).delete();
  await validate(context, current);
};
