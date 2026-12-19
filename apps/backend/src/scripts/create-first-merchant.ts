import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createFirstMerchant,
  readFirstMerchantCredentials,
} from "../lib/first-merchant";
export default async function createMerchant({ container }: ExecArgs) {
  if (process.env.FIRST_MERCHANT_CONFIRM !== "offline-first-account")
    throw Error(
      "Stop public apps and writers, then supply FIRST_MERCHANT_CONFIRM=offline-first-account",
    );
  const credentials = await readFirstMerchantCredentials(
    process.env.FIRST_MERCHANT_CREDENTIAL_FILE || "",
  );
  const { id } = await createFirstMerchant(container, credentials);
  container
    .resolve(ContainerRegistrationKeys.LOGGER)
    .info(
      `First merchant created: ${id}. Sign in through the normal dashboard login; no session or email/payment activation was created.`,
    );
}
