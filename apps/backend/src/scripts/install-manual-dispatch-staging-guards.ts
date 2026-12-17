import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled } from "../lib/order-operations/policy";
import { installManualDispatchGuards } from "../lib/order-operations/manual-dispatch-guards";
export default async function install({ container }: ExecArgs) {
  if (
    !orderOperationsInstalled() ||
    process.env.MANUAL_DISPATCH_GUARD_INSTALL_CONFIRM !==
      "isolated-staging-native-2.23.2"
  )
    throw Error("Explicit isolated staging guard install required");
  await container
    .resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION)
    .transaction(async (trx) => {
      await trx.raw(
        "set local lock_timeout='5s';set local statement_timeout='30s'",
      );
      await installManualDispatchGuards(trx);
    });
  console.log(
    "Manual dispatch guards installed; no order shipped and no provider called.",
  );
}
