import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { merchantCheckoutInstallation } from "../lib/payment-connection/merchant-checkout";
import { installConventionalStaging } from "../lib/order-operations/install-conventional-staging";
export default async function install({ container }: ExecArgs) {
  if (
    process.env.PAYMENT_CHECKOUT_STAGE !== "isolated-staging" ||
    process.env.CHECKOUT_STAGING_INSTALL_CONFIRM !==
      "fresh-offline-conventional-staging-native-2.23.2" ||
    process.env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED === "true"
  )
    throw Error(
      "Explicit fresh offline conventional staging installation required",
    );
  merchantCheckoutInstallation();
  await installConventionalStaging(
    container.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION),
  );
  console.log(
    "Conventional staging guards installed atomically. No provider call, account selection, email, stock or money action performed. Not a production activation.",
  );
}
