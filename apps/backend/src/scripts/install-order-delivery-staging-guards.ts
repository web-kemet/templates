import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled } from "../lib/order-operations/policy";
import { installDeliveryGuards } from "../lib/order-operations/delivery-guards";
export default async function install({ container }: ExecArgs) {
  if (
    !orderOperationsInstalled() ||
    process.env.ORDER_DELIVERY_GUARD_INSTALL_CONFIRM !==
      "isolated-staging-native-2.23.2"
  )
    throw Error("Explicit staging guard install required");
  const upgrade =
    process.env.ORDER_DELIVERY_GUARD_UPGRADE_CONFIRM ===
    "preserve-existing-delivery-facts-native-2.23.2";
  if (process.env.ORDER_DELIVERY_GUARD_UPGRADE_CONFIRM && !upgrade)
    throw Error("Invalid delivery upgrade confirmation");
  await container
    .resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION)
    .transaction((trx) => installDeliveryGuards(trx, { upgrade }));
  console.log(
    "Delivery guards installed; no delivery recorded or provider called.",
  );
}
