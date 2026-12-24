import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { merchantCheckoutInstallation } from "../lib/payment-connection/merchant-checkout";
import { verifyConventionalStaging } from "../lib/order-operations/verify-conventional-staging";
export default async function verify({ container }: ExecArgs) {
  if (process.env.PAYMENT_CHECKOUT_STAGE !== "isolated-staging")
    throw Error("Isolated staging required");
  merchantCheckoutInstallation();
  await verifyConventionalStaging(
    container.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION),
  );
  console.log(
    "Conventional staging installation markers and active guard groups verified. No provider call or data mutation; edge/provider/complete runtime acceptance is separate.",
  );
}
