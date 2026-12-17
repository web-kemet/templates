import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { nowpaymentsMerchantInstallation } from "../lib/payment-connection/nowpayments-activation";
import { installNativeAdmissionOrderGuards } from "../lib/checkout-persistence/native-order-guards";
import { installInitialAdmissionFreezeGuards } from "../lib/checkout-persistence/native-freeze";
import { installInitialInventoryGuards } from "../lib/checkout-persistence/native-inventory-guards";
import { installNativeAccountingGuards } from "../lib/checkout-persistence/native-accounting-guards";
import { installCheckoutOwnerGuards } from "../lib/checkout-persistence/checkout-owner";
import { assertNowpaymentsStagingGuards } from "../lib/payment-connection/nowpayments-guards";
/** One-time operator command, never run automatically or against an existing merchant DB. */
export default async function install({ container }: ExecArgs) {
  nowpaymentsMerchantInstallation();
  if (
    process.env.NOWPAYMENTS_STAGING_GUARD_INSTALL_CONFIRM !==
    "fresh-isolated-staging-database"
  )
    throw Error(
      "Explicit fresh isolated staging install confirmation required",
    );
  const db = container.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='30s'",
    );
    if (
      (await trx("gateway_checkout_owner").first()) ||
      (await trx("gateway_order_admission").first()) ||
      (await trx("gateway_attempt").first())
    )
      throw Error("Guard install requires fresh staging payment history");
    await installNativeAdmissionOrderGuards(trx);
    await installInitialAdmissionFreezeGuards(trx);
    await installInitialInventoryGuards(trx);
    await installNativeAccountingGuards(trx);
    await installCheckoutOwnerGuards(trx);
    await assertNowpaymentsStagingGuards(trx);
  });
  console.log(
    "Native NOWPayments staging guards installed. No account activation or provider call performed.",
  );
}
