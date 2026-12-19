import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createCustomerAccountWorkflow } from "@medusajs/medusa/core-flows";
import { merchantEmail } from "./email-address";

export function registrationProfile(raw: unknown) {
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    Object.keys(raw).sort().join() !== "first_name,last_name"
  )
    throw Error("Invalid registration");
  const b = raw as Record<string, unknown>;
  for (const key of ["first_name", "last_name"]) {
    if (
      typeof b[key] !== "string" ||
      !b[key].trim() ||
      b[key].length > 100 ||
      /[\x00-\x1f\x7f]/.test(b[key])
    )
      throw Error("Invalid registration");
  }
  return {
    first_name: String(b.first_name).trim(),
    last_name: String(b.last_name).trim(),
  };
}

/** Retry only a proven identity; never bind an existing customer found by email. */
export async function completeCustomerRegistration(
  scope: MedusaContainer,
  identityId: string,
  raw: unknown,
) {
  const profile = registrationProfile(raw);
  if (!/^authid_[A-Za-z0-9]+$/.test(identityId))
    throw Error("Registration unavailable");
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (lock) => {
    await lock.raw("set local statement_timeout='15000ms'");
    await lock.raw(
      "select pg_advisory_xact_lock(hashtextextended(?,741832904))",
      [identityId],
    );
    const auth = scope.resolve(Modules.AUTH);
    const identity = await auth.retrieveAuthIdentity(identityId, {
      relations: ["provider_identities"],
    });
    const metadata = identity.app_metadata || {};
    if (
      Object.entries(metadata).some(
        ([key, value]) =>
          key.endsWith("_id") && key !== "customer_id" && !!value,
      )
    )
      throw Error("Registration unavailable");
    const providers = identity.provider_identities || [];
    if (providers.length !== 1 || providers[0].provider !== "emailpass")
      throw Error("Registration unavailable");
    const email = merchantEmail(providers[0].entity_id);
    const customers = scope.resolve(Modules.CUSTOMER);
    if (metadata.customer_id) {
      if (typeof metadata.customer_id !== "string")
        throw Error("Registration unavailable");
      const customer = await customers.retrieveCustomer(metadata.customer_id);
      if (!customer.has_account || merchantEmail(customer.email) !== email)
        throw Error("Registration unavailable");
      // Prior success/lost response. Submitted profile never overwrites an existing account.
      return { customer_id: customer.id };
    }
    if (metadata.platform_registration_started)
      throw Error("Registration needs review");
    // Durable reservation BEFORE the native multi-step workflow. A crash without a
    // binding is ambiguous; never guess by email, delete records, or blindly rerun.
    await auth.updateAuthIdentities({
      id: identityId,
      app_metadata: { ...metadata, platform_registration_started: true },
    });
    const { result } = await createCustomerAccountWorkflow(scope).run({
      input: {
        authIdentityId: identityId,
        customerData: { email, ...profile },
      },
    });
    return { customer_id: result.id };
  });
}
