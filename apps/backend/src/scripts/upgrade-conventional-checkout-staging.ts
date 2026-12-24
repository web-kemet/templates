import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { merchantCheckoutInstallation } from "../lib/payment-connection/merchant-checkout";
import { installConventionalStaging } from "../lib/order-operations/install-conventional-staging";
export default async function upgrade({ container }: ExecArgs) {
  if (
    process.env.PAYMENT_CHECKOUT_STAGE !== "isolated-staging" ||
    process.env.CHECKOUT_STAGING_UPGRADE_CONFIRM !==
      "offline-restorable-backup-preserve-unpaid-carts-native-2.23.2" ||
    process.env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED === "true"
  )
    throw Error("Explicit offline preservation-safe staging upgrade required");
  merchantCheckoutInstallation();
  await installConventionalStaging(
    container.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION),
    "payment-off-upgrade",
  );
  console.log(
    "Payment-off staging guards installed atomically; existing unpaid carts/catalog/customer/configuration records preserved. No provider call, checkout selection or money/stock action.",
  );
}
