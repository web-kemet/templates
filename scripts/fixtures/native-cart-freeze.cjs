// Scratch-only native cart writer boundary. This is NOT a deployed migration.
const assert = require("node:assert/strict");
module.exports = async function cartFreeze({
  db,
  service,
  payment,
  orderService,
}) {
  const tables = [
    "cart",
    "cart_address",
    "cart_line_item",
    "cart_line_item_tax_line",
    "cart_line_item_adjustment",
    "cart_shipping_method",
    "cart_shipping_method_tax_line",
    "cart_shipping_method_adjustment",
    "credit_line",
    "cart_payment_collection",
    "payment_collection",
    "payment_session",
    "payment",
    "capture",
    "refund",
  ];
  await db.raw(`
 create table probe_cart_freeze(cart_id text primary key references cart(id), evidence jsonb not null);
 create function probe_cart_projection(target text) returns jsonb language sql as $$
 select jsonb_build_object('header',to_jsonb(c)-array['updated_at'],
 'addresses',coalesce((select jsonb_agg(to_jsonb(a) order by a.id) from cart_address a where a.id in(c.shipping_address_id,c.billing_address_id)),'[]'::jsonb),
 'items',coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from cart_line_item i where i.cart_id=c.id),'[]'::jsonb),
 'taxes',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from cart_line_item_tax_line t join cart_line_item i on i.id=t.item_id where i.cart_id=c.id),'[]'::jsonb),
 'adjustments',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from cart_line_item_adjustment t join cart_line_item i on i.id=t.item_id where i.cart_id=c.id),'[]'::jsonb),
 'shipping',coalesce((select jsonb_agg(to_jsonb(s) order by s.id) from cart_shipping_method s where s.cart_id=c.id),'[]'::jsonb),
 'shipping_taxes',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from cart_shipping_method_tax_line t join cart_shipping_method s on s.id=t.shipping_method_id where s.cart_id=c.id),'[]'::jsonb),
 'shipping_adjustments',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from cart_shipping_method_adjustment t join cart_shipping_method s on s.id=t.shipping_method_id where s.cart_id=c.id),'[]'::jsonb),
 'payment_links',coalesce((select jsonb_agg(to_jsonb(l) order by l.id) from cart_payment_collection l where l.cart_id=c.id),'[]'::jsonb),
 'payment_collections',coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from payment_collection p where p.id in(select l.payment_collection_id from cart_payment_collection l where l.cart_id=c.id)),'[]'::jsonb),
 'payment_sessions',coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from payment_session p where p.payment_collection_id in(select l.payment_collection_id from cart_payment_collection l where l.cart_id=c.id)),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from payment p where p.payment_collection_id in(select l.payment_collection_id from cart_payment_collection l where l.cart_id=c.id)),'[]'::jsonb),
 'captures',coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from capture p where p.payment_id in(select p.id from payment p join cart_payment_collection l on l.payment_collection_id=p.payment_collection_id where l.cart_id=c.id)),'[]'::jsonb),
 'refunds',coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from refund p where p.payment_id in(select p.id from payment p join cart_payment_collection l on l.payment_collection_id=p.payment_collection_id where l.cart_id=c.id)),'[]'::jsonb),
 'credits',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from credit_line t where t.cart_id=c.id),'[]'::jsonb)) from cart c where c.id=target $$;
 create function probe_cart_freeze_check() returns trigger language plpgsql as $$
 declare frozen probe_cart_freeze%rowtype;
 begin
  if current_setting('transaction_isolation') <> 'read committed' then raise exception 'Unsupported freeze isolation'; end if;
  -- Deliberately scans ALL frozen carts: correctness experiment, not scalable production routing.
  -- SERIALIZE all synthetic freeze checks before reading projections to close write skew.
  perform pg_advisory_xact_lock(76124091);
  for frozen in select * from probe_cart_freeze order by cart_id for update loop
   if exists(select 1 from cart_payment_collection own_link join cart_payment_collection other_link on other_link.payment_collection_id=own_link.payment_collection_id where own_link.cart_id=frozen.cart_id and other_link.cart_id<>frozen.cart_id and own_link.deleted_at is null and other_link.deleted_at is null) then raise exception 'Frozen payment collection shared'; end if;
   if frozen.evidence is distinct from probe_cart_projection(frozen.cart_id) then raise exception 'Frozen cart changed'; end if;
  end loop;
  return null;
 end $$;
 create function probe_cart_capture() returns trigger language plpgsql as $$ begin
  if current_setting('transaction_isolation') <> 'read committed' then raise exception 'Unsupported freeze isolation'; end if;
  perform pg_advisory_xact_lock(76124091);
  if exists(select 1 from cart_payment_collection own_link join cart_payment_collection other_link on other_link.payment_collection_id=own_link.payment_collection_id where own_link.cart_id=NEW.cart_id and other_link.cart_id<>NEW.cart_id and own_link.deleted_at is null and other_link.deleted_at is null) then raise exception 'Frozen payment collection shared'; end if;
  if NEW.evidence is distinct from probe_cart_projection(NEW.cart_id) then raise exception 'Stale cart freeze evidence'; end if;
  return NEW;
 end $$;
 create trigger probe_cart_capture before insert on probe_cart_freeze for each row execute function probe_cart_capture();
 create function probe_cart_freeze_evidence() returns trigger language plpgsql as $$ begin raise exception 'Frozen evidence immutable'; end $$;
 create trigger probe_freeze_immutable before update or delete on probe_cart_freeze for each row execute function probe_cart_freeze_evidence();
 create trigger probe_freeze_no_truncate before truncate on probe_cart_freeze for each statement execute function probe_cart_freeze_evidence();
 create function probe_cart_no_truncate() returns trigger language plpgsql as $$ begin if exists(select 1 from probe_cart_freeze) then raise exception 'Frozen cart prevents truncate'; end if; return null; end $$;
 `);
  try {
    for (const table of tables)
      await db.raw(
        `create constraint trigger probe_cart_frozen after insert or update or delete on "${table}" deferrable initially deferred for each row execute function probe_cart_freeze_check(); create trigger probe_cart_no_truncate before truncate on "${table}" for each statement execute function probe_cart_no_truncate();`,
      );
    const cart = await service.createCarts({
      currency_code: "usd",
      email: "synthetic@example.test",
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Fixture",
        address_1: "Test only",
        city: "Fixture",
        country_code: "us",
      },
      items: [
        { title: "Frozen synthetic item", quantity: 1, unit_price: "10.01" },
      ],
    });
    const other = await service.createCarts({ currency_code: "usd" });
    const collection = await payment.createPaymentCollections({
      currency_code: "usd",
      amount: "10.01",
    });
    await db("cart_payment_collection").insert({
      id: "fixture-cart-payment-link",
      cart_id: cart.id,
      payment_collection_id: collection.id,
    });
    await db("payment_session").insert({
      id: "fixture-session",
      payment_collection_id: collection.id,
      currency_code: "usd",
      amount: "10.01",
      raw_amount: JSON.stringify({ value: "10.01", precision: 20 }),
      provider_id: "fixture-no-network",
      data: JSON.stringify({ payment_id: "synthetic-obligation" }),
    });
    await db("payment").insert({
      id: "fixture-payment",
      payment_collection_id: collection.id,
      payment_session_id: "fixture-session",
      currency_code: "usd",
      amount: "10.01",
      raw_amount: JSON.stringify({ value: "10.01", precision: 20 }),
      provider_id: "fixture-no-network",
    });
    // Sharing must reject at capture too, not only on later changes.
    await db("cart_payment_collection").insert({
      id: "fixture-preexisting-share",
      cart_id: other.id,
      payment_collection_id: collection.id,
    });
    await assert.rejects(
      db.raw(
        "insert into probe_cart_freeze select id,probe_cart_projection(id) from cart where id=?",
        [cart.id],
      ),
      /Frozen payment collection shared/,
    );
    await db("cart_payment_collection")
      .where({ id: "fixture-preexisting-share" })
      .delete();
    // Evidence capture and row lock are one transaction. Real admission additionally needs
    // ownership, quote validity, stock, provider/config identity and financial-session checks.
    await db.transaction(async (trx) => {
      await trx("cart").where({ id: cart.id }).forUpdate().first();
      await trx.raw(
        "insert into probe_cart_freeze select id,probe_cart_projection(id) from cart where id=?",
        [cart.id],
      );
    });
    const line = await db("cart_line_item").where({ cart_id: cart.id }).first();
    const header = await db("cart").where({ id: cart.id }).first();
    const evidence = (
      await db("probe_cart_freeze").where({ cart_id: cart.id }).first()
    ).evidence;
    await assert.rejects(
      service.updateCarts(cart.id, { email: "changed@example.test" }),
      /Frozen cart changed/,
    );
    await assert.rejects(
      service.updateLineItems(line.id, { quantity: 2 }),
      /Frozen cart changed/,
    );
    await assert.rejects(
      db("cart_payment_collection").insert({
        id: "fixture-shared-payment-link",
        cart_id: other.id,
        payment_collection_id: collection.id,
      }),
      /Frozen payment collection shared/,
    );
    const otherCollection = await payment.createPaymentCollections({
      currency_code: "usd",
      amount: "10.01",
    });
    const writes = [
      () =>
        db("payment_session")
          .where({ id: "fixture-session" })
          .update({ payment_collection_id: otherCollection.id }),
      () =>
        db("payment")
          .where({ id: "fixture-payment" })
          .update({ payment_collection_id: otherCollection.id }),
      () =>
        db("cart_payment_collection")
          .where({ cart_id: cart.id })
          .update({ cart_id: other.id }),
      () => payment.updatePaymentCollections(collection.id, { amount: "99" }),
      () => db("cart_payment_collection").where({ cart_id: cart.id }).delete(),
      () =>
        db("payment_session")
          .where({ id: "fixture-session" })
          .update({ amount: 99 }),
      () =>
        db("payment_session")
          .where({ id: "fixture-session" })
          .update({ provider_id: "other-provider" }),
      () =>
        db("payment_session")
          .where({ id: "fixture-session" })
          .update({
            data: JSON.stringify({ payment_id: "reassigned-obligation" }),
          }),
      () =>
        db("payment_session")
          .where({ id: "fixture-session" })
          .update({ status: "authorized" }),
      () =>
        db("payment").where({ id: "fixture-payment" }).update({ amount: 99 }),
      () =>
        db("payment")
          .where({ id: "fixture-payment" })
          .update({ canceled_at: db.fn.now() }),
      () =>
        db("capture").insert({
          id: "fixture-capture",
          payment_id: "fixture-payment",
          amount: 1,
          raw_amount: JSON.stringify({ value: "1", precision: 20 }),
        }),
      () =>
        db("refund").insert({
          id: "fixture-refund",
          payment_id: "fixture-payment",
          amount: 1,
          raw_amount: JSON.stringify({ value: "1", precision: 20 }),
        }),
      () => db("cart").where({ id: cart.id }).update({ currency_code: "eur" }),
      () =>
        db("cart").where({ id: cart.id }).update({ completed_at: db.fn.now() }),
      () =>
        db("cart").where({ id: cart.id }).update({ deleted_at: db.fn.now() }),
      () =>
        db("cart_address")
          .where({ id: header.shipping_address_id })
          .update({ country_code: "ca" }),
      () =>
        db("cart_line_item")
          .where({ id: line.id })
          .update({ cart_id: other.id }),
      () =>
        db("cart_line_item")
          .where({ id: line.id })
          .update({
            raw_unit_price: JSON.stringify({ value: "999", precision: 20 }),
          }),
      () => db("cart_line_item").where({ id: line.id }).delete(),
      () =>
        db("cart_line_item_tax_line").insert({
          id: "fixture-cart-tax",
          item_id: line.id,
          code: "fixture",
          rate: 7,
        }),
      () =>
        db("cart_line_item_adjustment").insert({
          id: "fixture-cart-discount",
          item_id: line.id,
          amount: 1,
          raw_amount: JSON.stringify({ value: "1", precision: 20 }),
        }),
      () =>
        db("cart_shipping_method").insert({
          id: "fixture-cart-shipping",
          cart_id: cart.id,
          name: "Fixture",
          amount: 1,
          raw_amount: JSON.stringify({ value: "1", precision: 20 }),
        }),
      () =>
        db("credit_line").insert({
          id: "fixture-cart-credit",
          cart_id: cart.id,
          amount: 1,
          raw_amount: JSON.stringify({ value: "1", precision: 20 }),
        }),
    ];
    for (const write of writes)
      await assert.rejects(write(), /Frozen cart changed/);
    await assert.rejects(
      db("probe_cart_freeze").where({ cart_id: cart.id }).delete(),
      /immutable/,
    );
    await assert.rejects(
      db.raw("truncate cart_line_item cascade"),
      /prevents truncate/,
    );
    await service.updateCarts(other.id, { email: "unrelated@example.test" });
    assert.deepEqual(
      (await db.raw("select probe_cart_projection(?) as evidence", [cart.id]))
        .rows[0].evidence,
      evidence,
    );
    const race = await Promise.allSettled([
      service.updateCarts(cart.id, { email: "race@example.test" }),
      service.updateLineItems(line.id, { quantity: 3 }),
    ]);
    assert.equal(
      race.filter(
        (x) =>
          x.status === "rejected" &&
          /Frozen cart changed/.test(String(x.reason)),
      ).length,
      2,
    );
    // Reproduce a writer that starts BEFORE freeze and tries to commit AFTER it.
    // A parent-row lock alone does not fence independently inserted/updated children.
    const racing = await service.createCarts({
      currency_code: "usd",
      items: [{ title: "Race fixture", quantity: 1, unit_price: "5" }],
    });
    const racingLine = await db("cart_line_item")
      .where({ cart_id: racing.id })
      .first();
    let signalReady, release;
    const ready = new Promise((r) => (signalReady = r)),
      gate = new Promise((r) => (release = r));
    const writer = db.transaction(async (trx) => {
      await trx("cart_line_item")
        .where({ id: racingLine.id })
        .update({ quantity: 4 });
      signalReady();
      await gate;
    });
    const writerRejected = assert.rejects(writer, /Frozen cart changed/);
    await ready;
    try {
      await db.raw(
        "insert into probe_cart_freeze select id,probe_cart_projection(id) from cart where id=?",
        [racing.id],
      );
    } finally {
      release();
    }
    await writerRejected;
    assert.equal(
      Number(
        (await db("cart_line_item").where({ id: racingLine.id }).first())
          .quantity,
      ),
      1,
    );
    await assert.rejects(
      db.transaction(async (trx) => {
        await trx.raw("set transaction isolation level repeatable read");
        await trx.raw(
          "insert into probe_cart_freeze select id,probe_cart_projection(id) from cart where id=?",
          [other.id],
        );
      }),
      /Unsupported freeze isolation/,
    );
    await assert.rejects(
      db.transaction(async (trx) => {
        await trx.raw("set transaction isolation level repeatable read");
        await trx("cart_line_item")
          .where({ id: line.id })
          .update({ quantity: 4 });
      }),
      /Unsupported freeze isolation/,
    );
    const staleCart = await service.createCarts({ currency_code: "usd" });
    const stale = (
      await db.raw("select probe_cart_projection(?) as evidence", [
        staleCart.id,
      ])
    ).rows[0].evidence;
    await service.updateCarts(staleCart.id, {
      email: "changed-before-freeze@example.test",
    });
    await assert.rejects(
      db("probe_cart_freeze").insert({
        cart_id: staleCart.id,
        evidence: JSON.stringify(stale),
      }),
      /Stale cart freeze evidence/,
    );
    return {
      cart_order_quote: await require("./native-cart-order-quote.cjs")({
        db,
        cartService: service,
        orderService,
      }),
      writer_started_before_freeze_cannot_commit_after_it: true,
      stale_capture_rejects: true,
      unsupported_snapshot_isolation_rejects: true,
      payment_reassignment_and_shared_collection_reject: true,
      native_payment_collection_and_raw_session_payment_capture_refund_changes_reject: true,
      native_cart_and_line_writes_reject: true,
      direct_cart_address_financial_and_association_writes_reject: true,
      concurrent_mutations_both_reject: true,
      unrelated_native_cart_update_succeeds: true,
      evidence_immutable_and_truncate_reject: true,
      production_accepted: false,
    };
  } finally {
    for (const table of tables)
      await db.raw(
        `drop trigger if exists probe_cart_frozen on "${table}"; drop trigger if exists probe_cart_no_truncate on "${table}";`,
      );
    await db.raw(
      "drop function probe_cart_no_truncate(); drop function probe_cart_freeze_check(); drop table probe_cart_freeze; drop function probe_cart_freeze_evidence(); drop function probe_cart_projection(text); drop function probe_cart_capture();",
    );
  }
};
