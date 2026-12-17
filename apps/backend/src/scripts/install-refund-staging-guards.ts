import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled } from "../lib/order-operations/policy";
import { installNativeAdmissionOrderGuards } from "../lib/checkout-persistence/native-order-guards";
import { installRefundGuards } from "../lib/order-operations/refund-guards";
export default async function install({ container }: ExecArgs) {
  if (
    !orderOperationsInstalled() ||
    process.env.REFUND_GUARD_INSTALL_CONFIRM !==
      "isolated-staging-native-2.23.2"
  )
    throw Error("Explicit staging refund upgrade required");
  await container
    .resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION)
    .transaction(async (trx) => {
      await trx.raw(
        "set local lock_timeout='5s';set local statement_timeout='30s'",
      );
      const quote = await trx.raw(
        "select to_regprocedure('gateway_oq_order(text)') is not null as installed",
      );
      if (!quote.rows[0].installed)
        await installNativeAdmissionOrderGuards(trx);
      await installRefundGuards(trx);
    });
  console.log("Refund lifecycle staging guards installed. No provider called.");
}
