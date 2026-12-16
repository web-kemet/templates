import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { merchantEmail } from "./configuration";
export async function merchantEmailIdentity(
  scope: MedusaContainer,
  email: string,
) {
  const auth = scope.resolve(Modules.AUTH);
  const users = await scope
    .resolve(Modules.USER)
    .listUsers({ email }, { take: 2 });
  const identities = await auth.listProviderIdentities(
    { provider: "emailpass", entity_id: email },
    { take: 2 },
  );
  if (users.length !== 1 || identities.length !== 1)
    throw Error("Identity unavailable");
  if (!identities[0].auth_identity_id) throw Error("Identity unavailable");
  const identity = await auth.retrieveAuthIdentity(
    identities[0].auth_identity_id,
  );
  if (
    identity.app_metadata?.user_id !== users[0].id ||
    merchantEmail(users[0].email) !== email
  )
    throw Error("Identity unavailable");
  return { auth, user: users[0], identity };
}
