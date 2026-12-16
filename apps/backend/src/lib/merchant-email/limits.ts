import { createHmac } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { merchantEmailConfiguration } from "./configuration";
/** DB atomic counters, shared across replicas. No raw email/IP/token stored. */
export async function merchantEmailLimit(
  scope: MedusaContainer,
  action: string,
  identity: string,
  maximum = 5,
  cooldown = 60,
) {
  const { bridge } = merchantEmailConfiguration();
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const now = Date.now(),
    window = Math.floor(now / 3600000);
  const id = createHmac("sha256", bridge)
    .update(`${action}:${identity}:${window}`)
    .digest("hex");
  const result = await db.raw(
    `insert into merchant_email_limit (id,count,last_at,expires_at) values (?,1,now(),?) on conflict (id) do update set count=merchant_email_limit.count+1,last_at=now(),updated_at=now() where merchant_email_limit.count < ? and merchant_email_limit.last_at <= now() - (? * interval '1 second') returning id`,
    [id, new Date((window + 2) * 3600000), maximum, cooldown],
  );
  if (result.rows.length !== 1) throw Error("Try later");
}
export async function merchantEmailSendBudget(scope: MedusaContainer) {
  // Conservative combined reset+verification daily allowance, shared by all replicas.
  const day = Math.floor(Date.now() / 86400000);
  const { bridge } = merchantEmailConfiguration();
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const id = createHmac("sha256", bridge).update(`daily:${day}`).digest("hex");
  const result = await db.raw(
    `insert into merchant_email_limit (id,count,last_at,expires_at) values (?,1,now(),?) on conflict (id) do update set count=merchant_email_limit.count+1,last_at=now(),updated_at=now() where merchant_email_limit.count < 250 returning id`,
    [id, new Date((day + 2) * 86400000)],
  );
  if (result.rows.length !== 1) throw Error("Try later");
}
