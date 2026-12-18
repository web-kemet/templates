import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled } from "./policy";
const database = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
function enabled() {
  if (
    !orderOperationsInstalled() ||
    process.env.MERCHANT_ORDER_DELIVERY_ENABLED !== "true"
  )
    throw Error("Delivery unavailable");
}
export async function readDeliveries(scope: MedusaContainer) {
  enabled();
  return database(scope).transaction(async (trx) => {
    await trx.raw(
      "set transaction isolation level repeatable read, read only;set local statement_timeout='3000ms'",
    );
    const result =
      await trx.raw(`select o.id,o.display_id,o.currency_code,d.created_at as delivered_at,
    case when d.id is null then gateway_delivery_revision(o.id) else null end revision
    from "order" o left join merchant_order_delivery d on d.order_id=o.id
    where o.deleted_at is null and (d.id is not null or exists(select 1 from order_fulfillment l where l.order_id=o.id and l.deleted_at is null))
    order by o.created_at desc,o.id limit 100`);
    return {
      orders: result.rows.filter((r: any) => r.revision || r.delivered_at),
      limit: 100,
    };
  });
}
export async function confirmDelivery(
  scope: MedusaContainer,
  actor: string,
  id: string,
  command: { command_id: string; revision: string },
) {
  enabled();
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !/^order_[A-Za-z0-9]+$/.test(id) ||
    !/^[a-f0-9]{32}$/.test(command.command_id) ||
    !/^[a-f0-9]{64}$/.test(command.revision)
  )
    throw Error("Invalid delivery");
  return database(scope).transaction(async (trx) => {
    await trx.raw(`set local lock_timeout='5s';set local statement_timeout='30000ms';select pg_advisory_xact_lock(76124101);
    lock table merchant_order_delivery,merchant_order_refund,merchant_order_operation,"order",order_item,order_fulfillment,fulfillment,fulfillment_item,payment,capture,refund in share row exclusive mode`);
    const prior = await trx("merchant_order_delivery")
      .where({ order_id: id })
      .first();
    if (prior) {
      if (
        prior.command_id !== command.command_id ||
        prior.revision !== command.revision
      )
        throw Error("Delivery already recorded; reload");
      return { state: "delivered", replay: true };
    }
    const installed = await trx.raw(
      `select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname='gateway_delivery_check'`,
    );
    if (installed.rows[0].n !== 5) throw Error("Delivery guards unavailable");
    const [row] = await trx("merchant_order_delivery")
      .insert({
        id: "assigned-by-database",
        order_id: id,
        actor_id: actor,
        command_id: command.command_id,
        revision: command.revision,
        created_at: new Date(),
        effect: {},
      })
      .returning("id");
    await trx.raw(
      `update fulfillment f set delivered_at=e.delivered_at,updated_at=e.updated_at from jsonb_populate_recordset(null::fulfillment,(select coalesce(effect->'fulfillments',jsonb_build_array(effect->'fulfillment')) from merchant_order_delivery where id=?)) e where f.id=e.id`,
      [row.id],
    );
    await trx.raw(
      `update order_item i set delivered_quantity=e.delivered_quantity,raw_delivered_quantity=e.raw_delivered_quantity,updated_at=e.updated_at from jsonb_populate_recordset(null::order_item,(select effect->'items' from merchant_order_delivery where id=?)) e where i.id=e.id`,
      [row.id],
    );
    return { state: "delivered", replay: false };
  });
}
