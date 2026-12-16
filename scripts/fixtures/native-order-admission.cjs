// TEST-ONLY transactional binding prototype. Not a production migration or complete coordinator.
const assert = require("node:assert/strict");
module.exports = async function probeAdmission({
  db,
  service,
  input,
  counts,
  referenceOrderId,
}) {
  await db.raw(`
 create table probe_order_admission (
   id text primary key, cart_id text not null unique, currency_code text not null,
   state text not null check(state in ('authorized','bound')), order_id text unique,
   constraint probe_admission_state check ((state='authorized' and order_id is null) or (state='bound' and order_id is not null)),
   constraint probe_admission_order_fk foreign key(order_id) references "order"(id) on delete restrict deferrable initially deferred
 );
 create function probe_bind_order() returns trigger language plpgsql as $$
 declare admission probe_order_admission%rowtype; marker text;
 begin
   if TG_OP='INSERT' then
     if not coalesce(NEW.metadata ? 'probe_order_admission',false) then return NEW; end if;
     if jsonb_typeof(NEW.metadata->'probe_order_admission') <> 'string' then raise exception 'Admission marker must be a string'; end if;
     marker := NEW.metadata->>'probe_order_admission';
     select * into admission from probe_order_admission where id=marker for update;
     if not FOUND or admission.state <> 'authorized' or admission.order_id is not null or admission.currency_code <> NEW.currency_code then raise exception 'Admission unavailable'; end if;
     update probe_order_admission set state='bound',order_id=NEW.id where id=marker;
     return NEW;
   end if;
   select * into admission from probe_order_admission where order_id=OLD.id;
   if FOUND then
     if TG_OP='DELETE' then raise exception 'Admitted order cannot be deleted'; end if;
     if NEW.id is distinct from OLD.id or NEW.deleted_at is not null or NEW.currency_code is distinct from OLD.currency_code or NEW.metadata->>'probe_order_admission' is distinct from admission.id then raise exception 'Admitted identity cannot change'; end if;
   elsif TG_OP='UPDATE' and coalesce(NEW.metadata ? 'probe_order_admission',false) then raise exception 'Cannot attach admission to pre-existing order';
   end if;
   if TG_OP='DELETE' then return OLD; end if; return NEW;
 end $$;
 create trigger probe_bind_order before insert or update or delete on "order" for each row execute function probe_bind_order();
 create function probe_protected_link() returns trigger language plpgsql as $$
 declare admission probe_order_admission%rowtype;
 begin
   if TG_OP in ('UPDATE','DELETE') then
     if exists(select 1 from probe_order_admission where cart_id=OLD.cart_id) then raise exception 'Protected link history cannot change'; end if;
   end if;
   if TG_OP='DELETE' then return OLD; end if;
   select * into admission from probe_order_admission where cart_id=NEW.cart_id for update;
   if FOUND and (admission.state <> 'bound' or admission.order_id is distinct from NEW.order_id or NEW.deleted_at is not null) then raise exception 'Protected link requires admitted order'; end if;
   return NEW;
 end $$;
 create trigger probe_protected_link before insert or update or delete on order_cart for each row execute function probe_protected_link();
 `);
  const quote = await require("./native-order-quote.cjs")({
    db,
    referenceOrderId,
  });
  const create = (id, delta = {}) =>
    service.createOrders({
      ...input(),
      ...delta,
      metadata: { probe_order_admission: id },
    });
  const reserve = (id, cart, expected = quote.expected) =>
    db("probe_order_admission").insert({
      id,
      cart_id: cart,
      currency_code: "usd",
      state: "authorized",
      expected_quote: JSON.stringify(expected),
    });
  const report = {};
  try {
    await reserve("admission_concurrent", "cart_admission_concurrent");
    const before = await counts();
    const results = await Promise.allSettled([
      create("admission_concurrent"),
      create("admission_concurrent"),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    const bound = await db("probe_order_admission")
      .where({ id: "admission_concurrent" })
      .first();
    assert.equal(bound.state, "bound");
    assert.equal(
      bound.order_id,
      results.find((r) => r.status === "fulfilled").value.id,
    );
    const after = await counts();
    assert.equal(after.order, before.order + 1);
    assert.equal(after.order_line_item, before.order_line_item + 1);
    assert.equal(after.order_item, before.order_item + 1);
    report.concurrent_native_creates_one_bound_order = true;
    // Model acknowledgement loss by ignoring the returned order and reading persisted admission.
    await assert.rejects(create("admission_concurrent"));
    assert.equal((await db("order").where({ id: bound.order_id })).length, 1);
    assert.deepEqual(await counts(), after);
    report.committed_admission_resolves_order_without_replay = true;
    await assert.rejects(create("admission_missing"));
    await reserve("admission_wrong_currency", "cart_admission_currency");
    await assert.rejects(
      create("admission_wrong_currency", { currency_code: "eur" }),
    );
    assert.equal(
      (
        await db("probe_order_admission")
          .where({ id: "admission_wrong_currency" })
          .first()
      ).state,
      "authorized",
    );
    report.unknown_admission_and_currency_mismatch_reject = true;
    await assert.rejects(
      db("order_cart").insert({
        id: "ordcart_probe_wrong",
        cart_id: bound.cart_id,
        order_id: "order_unrelated",
      }),
    );
    await db("order_cart").insert({
      id: "ordcart_probe_valid",
      cart_id: bound.cart_id,
      order_id: bound.order_id,
    });
    await assert.rejects(
      db("order_cart")
        .where({ cart_id: bound.cart_id })
        .update({ order_id: "order_unrelated" }),
    );
    await assert.rejects(
      db("order_cart").where({ cart_id: bound.cart_id }).delete(),
    );
    await assert.rejects(
      db("order").where({ id: bound.order_id }).update({ metadata: {} }),
    );
    await assert.rejects(service.deleteOrders([bound.order_id]));
    report.protected_link_and_bound_identity_reject_reassignment = true;
    await reserve("admission_rollback", "cart_admission_rollback");
    const rollbackBefore = await counts();
    await db.raw(`create sequence probe_admission_fault_seen;
    create function probe_admission_late_fault() returns trigger language plpgsql as $$ begin perform nextval('probe_admission_fault_seen'); raise exception 'Injected admission late fault'; end $$;
    create trigger probe_admission_late_fault before insert on order_item for each row execute function probe_admission_late_fault();`);
    try {
      await assert.rejects(create("admission_rollback"), (e) =>
        /Injected admission late fault/.test(e.message),
      );
      assert.equal(
        (await db.raw("select is_called from probe_admission_fault_seen"))
          .rows[0].is_called,
        true,
      );
      assert.equal(
        (
          await db("probe_order_admission")
            .where({ id: "admission_rollback" })
            .first()
        ).state,
        "authorized",
      );
      assert.equal(
        (
          await db("probe_order_admission")
            .where({ id: "admission_rollback" })
            .first()
        ).order_id,
        null,
      );
      assert.deepEqual(await counts(), rollbackBefore);
    } finally {
      await db.raw(
        "drop trigger probe_admission_late_fault on order_item; drop function probe_admission_late_fault(); drop sequence probe_admission_fault_seen;",
      );
    }
    // Retry only after an observed SQL rollback in this controlled fixture; NOT a timeout policy.
    const retried = await create("admission_rollback");
    assert.equal(
      (
        await db("probe_order_admission")
          .where({ id: "admission_rollback" })
          .first()
      ).order_id,
      retried.id,
    );
    report.late_abort_rolls_back_admission_and_order_atomically = true;
    report.retry_after_observed_rollback_succeeds = true;
    const unrelated = await service.createOrders(input());
    assert.ok(unrelated.id);
    await assert.rejects(
      db("order")
        .where({ id: unrelated.id })
        .update({
          metadata: { probe_order_admission: "admission_concurrent" },
        }),
    );
    report.cannot_attach_admission_to_preexisting_order = true;
    report.unrelated_native_order_creation_unaffected = true;
    report.quote_prototype = await require("./native-order-quote-cases.cjs")({
      db,
      service,
      input,
      reserve,
      create,
      counts,
    });
    report.crash_prototype = await require("./native-order-crash.cjs")({
      db,
      reserve,
      create,
      input,
      counts,
    });
    report.production_accepted = false;
    return report;
  } finally {
    await quote.cleanup();
    // Destroy TEST evidence/guards only. Production evidence must not be removed this way.
    await db.raw(
      'drop trigger probe_protected_link on order_cart; drop function probe_protected_link(); drop trigger probe_bind_order on "order"; drop function probe_bind_order(); drop table probe_order_admission;',
    );
  }
};
