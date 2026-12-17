import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { initialFreezeTables } from "./native-freeze";
import { reserveAdmissionInventory } from "./reserve-inventory";

/**
 * Record ALREADY-admitted external settlement locally, not a provider authorize/capture
 * request. Source-unrouted; caller must authenticate the shopper/coordinator separately.
 * One transaction, no network, no implicit refund/cancel or native workflow compensation.
 * Native SQL is pinned to Medusa 2.23.2, with exact terminal/restored-graph guards.
 */
export async function completePreparedAdmission(
  trx: Knex.Transaction,
  admissionId: string,
) {
  if (trx?.isTransaction !== true || !/^goa_[a-f0-9]{64}$/.test(admissionId))
    throw Error("Invalid accounting admission");
  const isolation = await trx.raw(
    "select current_setting('transaction_isolation') as isolation",
  );
  if (isolation.rows[0]?.isolation !== "read committed")
    throw Error("Admission accounting isolation unsupported");
  await trx.raw(
    `lock table ${initialFreezeTables.map((t) => `"${t}"`).join(",")},order_payment_collection,order_transaction,order_summary in share row exclusive mode`,
  );
  const guards = await trx.raw(
    `select count(*)::integer as n from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace ns on ns.oid=c.relnamespace where ns.nspname=current_schema() and t.tgenabled='O' and ((c.relname='gateway_admission_accounting' and t.tgname='gateway_accounting_begin') or (c.relname in ('gateway_admission_accounting','gateway_admission_paid_event','order_transaction','order_payment_collection','order_summary') and t.tgname='gateway_accounting_deferred_check'))`,
  );
  if (guards.rows[0]?.n !== 6)
    throw Error("Native accounting guards unavailable");
  const journal = await trx("gateway_order_admission")
    .where({ id: admissionId })
    .forUpdate()
    .first();
  if (!journal) throw Error("Admission unavailable");
  const previous = await trx("gateway_admission_accounting")
    .where({ admission_id: admissionId })
    .first();
  if (previous) {
    await trx.raw("select gateway_assert_admission_accounting(?)", [
      admissionId,
    ]);
    return {
      phase: "accounted" as const,
      admission_id: admissionId,
      order_id: previous.order_id,
    };
  }
  const job = await trx("gateway_checkout_preparation")
    .where({ admission_id: admissionId, state: "prepared" })
    .first();
  if (!job) throw Error("Prepared checkout required");
  await reserveAdmissionInventory(trx, admissionId, job.location_id);
  const bound = await trx("gateway_admission_order")
    .where({ admission_id: admissionId })
    .first();
  if (!bound) throw Error("Bound checkout order required");
  // The BEFORE trigger derives identities, time and the original financial fields;
  // the deferred check refuses a committed intent without every exact native effect.
  await trx.raw(
    `insert into gateway_admission_accounting(admission_id,order_id) values(?,?)`,
    [admissionId, bound.order_id],
  );
  await trx.raw(
    `
    insert into payment(id,amount,raw_amount,currency_code,provider_id,data,metadata,payment_collection_id,payment_session_id,captured_at,created_at,updated_at)
    select a.payment_id,(j.quote->'totals'->>'total')::numeric,jsonb_build_object('value',trim_scale((j.quote->'totals'->>'total')::numeric)::text,'precision',20),s.currency_code,s.provider_id,s.data,jsonb_build_object('gateway_admission_id',j.id),s.payment_collection_id,s.id,a.completed_at,a.completed_at,a.completed_at
    from gateway_admission_accounting a join gateway_order_admission j on j.id=a.admission_id join payment_session s on s.id=j.session_id where a.admission_id=?;
  `,
    [admissionId],
  );
  await trx.raw(
    `insert into capture(id,payment_id,amount,raw_amount,metadata,created_at,updated_at)
    select a.capture_id,p.id,p.amount,p.raw_amount,p.metadata,a.completed_at,a.completed_at from gateway_admission_accounting a join payment p on p.id=a.payment_id where a.admission_id=?`,
    [admissionId],
  );
  await trx.raw(
    `update payment_session s set status='authorized',authorized_at=a.completed_at from gateway_admission_accounting a join gateway_order_admission j on j.id=a.admission_id where a.admission_id=? and s.id=j.session_id`,
    [admissionId],
  );
  await trx.raw(
    `update payment_collection pc set status='completed',completed_at=a.completed_at,authorized_amount=p.amount,captured_amount=p.amount,raw_authorized_amount=p.raw_amount,raw_captured_amount=p.raw_amount from gateway_admission_accounting a join payment p on p.id=a.payment_id where a.admission_id=? and pc.id=p.payment_collection_id`,
    [admissionId],
  );
  await trx.raw(
    `insert into order_payment_collection(id,order_id,payment_collection_id) select 'ordpay_'||substring(a.admission_id from 5),a.order_id,p.payment_collection_id from gateway_admission_accounting a join payment p on p.id=a.payment_id where a.admission_id=?`,
    [admissionId],
  );
  await trx.raw(
    `insert into order_transaction(id,order_id,version,amount,raw_amount,currency_code,reference,reference_id,created_at,updated_at) select a.transaction_id,a.order_id,1,p.amount,p.raw_amount,p.currency_code,'capture',a.capture_id,a.completed_at,a.completed_at from gateway_admission_accounting a join payment p on p.id=a.payment_id where a.admission_id=?`,
    [admissionId],
  );
  await trx.raw(
    `update order_summary s set totals=gateway_accounted_summary(a.initial_summary,p.amount) from gateway_admission_accounting a join payment p on p.id=a.payment_id where a.admission_id=? and s.order_id=a.order_id and s.version=1`,
    [admissionId],
  );
  await trx.raw(
    `update cart c set completed_at=a.completed_at from gateway_admission_accounting a join gateway_order_admission j on j.id=a.admission_id where a.admission_id=? and c.id=j.cart_id`,
    [admissionId],
  );
  await trx("gateway_admission_paid_event").insert({
    admission_id: admissionId,
    type: "gateway.order.paid.v1",
  });
  await trx.raw("select gateway_assert_admission_accounting(?)", [admissionId]);
  return {
    phase: "accounted" as const,
    admission_id: admissionId,
    order_id: bound.order_id,
  };
}
