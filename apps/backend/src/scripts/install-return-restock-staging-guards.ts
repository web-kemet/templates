import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled } from "../lib/order-operations/policy";
export default async function install({ container }: ExecArgs) {
  if (
    !orderOperationsInstalled() ||
    process.env.RETURN_RESTOCK_INSTALL_CONFIRM !==
      "isolated-staging-native-2.23.2"
  )
    throw Error("Explicit isolated staging confirmation required");
  await container
    .resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION)
    .transaction(async (trx) => {
      await trx.raw(
        "select pg_advisory_xact_lock(76124101);lock table merchant_return_restock_install,merchant_return_restock in access exclusive mode",
      );
      const guards = await trx.raw(
        "select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname in ('merchant_return_stock_check','merchant_return_stock_guard','merchant_return_inventory_truncate','merchant_return_restock_begin')",
      );
      if (guards.rows[0].n !== 6) throw Error("Active restock guards required");
      await trx("merchant_return_restock_install").insert({ version: 1 });
    });
  console.log(
    "Return restock guards enabled; no inventory or payment change made.",
  );
}
