import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
/** Rate counters only. Never delete session fences, tokens, users or verification evidence. */
export default async function cleanupMerchantEmailLimits(
  scope: MedusaContainer,
) {
  if (
    process.env.MERCHANT_AUTH_EMAIL_ENABLED !== "true" &&
    process.env.CUSTOMER_AUTH_EMAIL_ENABLED !== "true" &&
    process.env.AUTH_RATE_LIMIT_ENABLED !== "true"
  )
    return;
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  await db.transaction(async (trx) => {
    await trx.raw("set local statement_timeout='5000ms'");
    const rows = await trx("merchant_email_limit")
      .where("expires_at", "<", trx.fn.now())
      .select("id")
      .limit(5000)
      .forUpdate()
      .skipLocked();
    if (rows.length)
      await trx("merchant_email_limit")
        .whereIn(
          "id",
          rows.map((r) => r.id),
        )
        .where("expires_at", "<", trx.fn.now())
        .delete();
  });
}
export const config = {
  name: "merchant-email-limit-cleanup",
  schedule: "* * * * *",
};
