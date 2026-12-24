import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { assessConventionalUpgrade } from "../lib/order-operations/conventional-upgrade";
export default async function assess({ container }: ExecArgs) {
  const result = await assessConventionalUpgrade(
    container.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION),
  );
  console.log(JSON.stringify(result));
  if (result.state === "blocked")
    throw Error(
      "Upgrade assessment blocked; preserve data and obtain a bounded reviewed path",
    );
}
