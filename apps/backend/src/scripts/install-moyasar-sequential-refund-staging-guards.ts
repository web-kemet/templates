import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled } from "../lib/order-operations/policy";
import { installMoyasarSequentialRefundGuards } from "../lib/order-operations/moyasar-sequential-refund-install";
export default async function install({ container }: ExecArgs) {
  if (
    !orderOperationsInstalled() ||
    process.env.MOYASAR_SEQUENTIAL_REFUND_INSTALL_CONFIRM !==
      "isolated-staging-native-2.23.2"
  )
    throw Error("Explicit isolated staging confirmation required");
  await container
    .resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION)
    .transaction(installMoyasarSequentialRefundGuards);
  console.log(
    "Moyasar sequential partial refund guards installed; no provider or accounting effects. Iyzico unchanged.",
  );
}
