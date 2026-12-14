import { assertDemoMaintenanceOnly } from "../lib/checkout-internal-write"
import type { ExecArgs } from "@medusajs/framework/types"
import { createCustomerAccountWorkflow } from "@medusajs/medusa/core-flows"
import { Modules } from "@medusajs/framework/utils"

/** Explicit local credentials only; never creates or resets production accounts. */
export default async function seedAccounts({ container }: ExecArgs) {
  assertDemoMaintenanceOnly()
  if (process.env.NODE_ENV === "production") throw new Error("Demo accounts forbidden in production")
  const email = process.env.SEED_CUSTOMER_EMAIL
  const password = process.env.SEED_CUSTOMER_PASSWORD
  if (!email || !password || password.length < 16) throw new Error("Set SEED_CUSTOMER_EMAIL and a SEED_CUSTOMER_PASSWORD of at least 16 characters")
  const customers = container.resolve(Modules.CUSTOMER)
  const auth = container.resolve(Modules.AUTH)
  let [customer] = await customers.listCustomers({ email })
  if (customer?.has_account) return
  if (customer) throw new Error("Existing guest customer requires account linking; refusing duplicate")
  const { success, authIdentity, error } = await auth.register("emailpass", { body: { email, password } })
  if (!success || !authIdentity) throw new Error(error || "Customer auth registration failed")
  await createCustomerAccountWorkflow(container).run({ input: { authIdentityId: authIdentity.id, customerData: { email, first_name: "Demo", last_name: "Customer" } } })
}
