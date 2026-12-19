import { constants } from "node:fs";
import { open } from "node:fs/promises";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { merchantEmail } from "./email-address";

/** Operator-only credentials: no password in argv, environment values or URLs. */
export async function readFirstMerchantCredentials(path: string) {
  if (!path || !path.startsWith("/"))
    throw Error("Supply an absolute credential-file path");
  const file = await open(
    path,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const stat = await file.stat();
    if (
      !stat.isFile() ||
      stat.size > 4096 ||
      (stat.mode & 0o077) !== 0 ||
      stat.nlink !== 1
    )
      throw Error(
        "Credentials must be a private regular file (0600), at most 4096 bytes",
      );
    const raw = await file.readFile({ encoding: "utf8" });
    const value = JSON.parse(raw);
    if (
      !value ||
      Array.isArray(value) ||
      Object.keys(value).sort().join() !== "email,password"
    )
      throw Error("Expected email and password only");
    const email = merchantEmail(value.email);
    if (
      typeof value.password !== "string" ||
      value.password.length < 16 ||
      value.password.length > 128 ||
      /[\x00-\x1f\x7f]/.test(value.password)
    )
      throw Error(
        "Choose a new password of 16–128 characters without control characters",
      );
    return { email, password: value.password };
  } catch {
    throw Error("Invalid private merchant credential file; contents withheld");
  } finally {
    await file.close();
  }
}

/** Offline first account creation, not recovery, invitations or a public claim API. */
export async function createFirstMerchant(
  scope: MedusaContainer,
  credentials: { email: string; password: string },
) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (lock) => {
    const acquired = await lock.raw(
      "select pg_try_advisory_xact_lock(741832901) as acquired",
    );
    if (acquired.rows[0]?.acquired !== true)
      throw Error("Another installer is running");
    // Include soft-deleted records: deleting an account must never reopen first-run setup.
    if (
      (await lock("user").first("id")) ||
      (await lock("auth_identity").first("id")) ||
      (await lock("invite").first("id"))
    )
      throw Error(
        "First merchant setup is closed; existing accounts/identities/invitations require recovery, not provisioning",
      );
    const stores = await scope
      .resolve(Modules.STORE)
      .listStores({}, { take: 2 });
    const locations = await scope
      .resolve(Modules.STOCK_LOCATION)
      .listStockLocations({}, { take: 2 });
    if (
      stores.length !== 1 ||
      locations.length !== 1 ||
      stores[0].default_location_id !== locations[0].id ||
      !stores[0].default_sales_channel_id
    )
      throw Error("Complete empty-installation provisioning first");
    // Native CLI semantics, without argv passwords, invitation tokens or new auth logic.
    // Workflows have independent transactions; a partial failure intentionally closes
    // setup through the surviving user/identity. Never delete or retry it automatically.
    try {
      const { result: users } = await scope
        .resolve(Modules.WORKFLOW_ENGINE)
        .run("create-users-workflow", {
          input: { users: [{ email: credentials.email }] },
        });
      const auth = scope.resolve(Modules.AUTH);
      const { authIdentity, error } = await auth.register("emailpass", {
        body: credentials,
      });
      if (error || !authIdentity) throw Error();
      await auth.updateAuthIdentities({
        id: authIdentity.id,
        app_metadata: { user_id: users[0].id },
      });
      return { id: users[0].id as string };
    } catch {
      throw Error(
        "Merchant creation did not finish cleanly. Stop and inspect native user/auth records; do not delete records or rerun blindly. No credential contents returned.",
      );
    }
  });
}
