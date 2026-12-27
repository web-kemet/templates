import type { MedusaContainer } from "@medusajs/framework/types";
import { createHmac } from "node:crypto";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { merchantEmail } from "../email-address";
import { runtimeCustomerEmailConfiguration } from "./configuration";
import { sealMerchantMail } from "../merchant-email/queue";
export const customerEmailEvent = "customer.account_email_requested";
export async function customerEmailIdentity(
  scope: MedusaContainer,
  email: string,
) {
  const auth = scope.resolve(Modules.AUTH),
    customers = await scope
      .resolve(Modules.CUSTOMER)
      .listCustomers({ email }, { take: 2 });
  const providers = await auth.listProviderIdentities(
    { provider: "emailpass", entity_id: email },
    { take: 2 },
  );
  if (
    customers.length !== 1 ||
    !customers[0].has_account ||
    providers.length !== 1 ||
    !providers[0].auth_identity_id
  )
    throw Error("Identity unavailable");
  const identity = await auth.retrieveAuthIdentity(
    providers[0].auth_identity_id,
  );
  // Customer recovery must never change a merchant/shared identity's credentials.
  if (
    identity.app_metadata?.customer_id !== customers[0].id ||
    identity.app_metadata?.user_id ||
    merchantEmail(customers[0].email) !== email
  )
    throw Error("Identity unavailable");
  return { auth, identity, customer: customers[0] };
}
export async function customerEmailLimit(
  scope: MedusaContainer,
  action: string,
  identity: string,
  max = 5,
  cooldown = 60,
) {
  const { bridge } = await runtimeCustomerEmailConfiguration(scope),
    now = Date.now(),
    window = Math.floor(now / 3600000);
  const id =
    "customer:" +
    createHmac("sha256", bridge)
      .update(`${action}:${identity}:${window}`)
      .digest("hex");
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const result = await db.raw(
    `insert into merchant_email_limit(id,count,last_at,expires_at) values(?,1,now(),?) on conflict(id) do update set count=merchant_email_limit.count+1,last_at=now(),updated_at=now() where merchant_email_limit.count<? and merchant_email_limit.last_at<=now()-(?*interval '1 second') returning id`,
    [id, new Date((window + 2) * 3600000), max, cooldown],
  );
  if (result.rows.length !== 1) throw Error("Try later");
}
export async function enqueueCustomerMail(
  scope: MedusaContainer,
  email: string,
  kind: "reset" | "verify",
  token: string,
  locale: string,
  expires: number,
) {
  await scope.resolve(Modules.EVENT_BUS).emit({
    name: customerEmailEvent,
    data: sealMerchantMail(
      { email, kind, token, locale, expires },
      await runtimeCustomerEmailConfiguration(scope),
    ),
  });
}
