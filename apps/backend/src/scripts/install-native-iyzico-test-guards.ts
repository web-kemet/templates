import { merchantCheckoutInstallation } from "../lib/payment-connection/merchant-checkout";
import type { ExecArgs } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { nativeIyzicoTestConfiguration } from "../lib/native-iyzico-configuration";
import { installCheckoutOwnerGuards } from "../lib/checkout-persistence/checkout-owner";
/** Explicit post-migration setup, never automatic on startup or against a merchant DB. */
export default async function install({ container }: ExecArgs) {
  if (
    !(process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
      ? merchantCheckoutInstallation()
      : nativeIyzicoTestConfiguration().enabled) ||
    process.env.IYZICO_TEST_GUARD_INSTALL_CONFIRM !==
      "isolated-staging-database"
  )
    throw Error(
      "Explicit isolated staging guard-install confirmation required",
    );
  const db = container.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='30s'",
    );
    const result = await trx.raw(
      "select count(*)::integer as n from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname=current_schema() and t.tgenabled='O' and ((c.relname='gateway_checkout_owner' and t.tgname in ('gateway_checkout_owner_immutable','gateway_checkout_owner_no_truncate','gateway_checkout_owner_capture')) or (c.relname='cart' and t.tgname='gateway_checkout_owner_cart_guard'))",
    );
    if (result.rows[0]?.n === 4) return;
    if (result.rows[0]?.n !== 2)
      throw Error("Unexpected ownership guard schema; review required");
    await installCheckoutOwnerGuards(trx);
  });
  console.log(
    "Native checkout owner guards installed/verified for isolated iyzico staging. No gateway request performed.",
  );
}
