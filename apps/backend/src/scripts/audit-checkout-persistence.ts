import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { observeCheckoutPersistence } from "../lib/checkout-persistence/observe";
/** Explicit operator command. Catalog-only, no merchant rows, DDL or provider requests. */
export default async function auditCheckoutPersistence({
  container,
}: ExecArgs) {
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const report = await observeCheckoutPersistence(db);
  container
    .resolve(ContainerRegistrationKeys.LOGGER)
    .info(JSON.stringify(report));
  if (!report.base_schema_compatible)
    throw Error(
      "Checkout persistence schema is incompatible; no activation permitted",
    );
}
