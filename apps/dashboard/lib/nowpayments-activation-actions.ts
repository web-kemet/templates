"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
export type CryptoActivationState = {
  revision: number;
  attempt: number;
  notice?: "changed" | "review";
};
export async function nowpaymentsActivationAction(
  previous: CryptoActivationState,
  form: FormData,
): Promise<CryptoActivationState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const failure = {
      ...previous,
      attempt: previous.attempt + 1,
      notice: "review" as const,
    },
    operation = String(form.get("operation")),
    password = form.get("password"),
    mfa = form.get("mfa_code") || "",
    revision = String(form.get("revision"));
  if (
    !["enable", "start_drain", "finish_drain"].includes(operation) ||
    form.get("confirmation") !== "yes" ||
    typeof password !== "string" ||
    !password ||
    password.length > 128 ||
    typeof mfa !== "string" ||
    (mfa !== "" && !/^[0-9]{6,8}$/.test(mfa)) ||
    !/^[0-9]{1,10}$/.test(revision)
  )
    return failure;
  try {
    const result = await admin<{ revision: number; state: string }>(
      "/nowpayments-activation",
      {
        operation,
        revision: Number(revision),
        password,
        mfa_code: mfa,
        confirmation: "isolated_staging_external_crypto",
      },
    );
    if (
      result.revision !== Number(revision) + 1 ||
      result.state !==
        (
          {
            enable: "enabled",
            start_drain: "draining",
            finish_drain: "disabled",
          } as Record<string, string>
        )[operation]
    )
      return failure;
    revalidatePath(`/${locale}/payments/connection`);
    return {
      revision: result.revision,
      attempt: previous.attempt + 1,
      notice: "changed",
    };
  } catch {
    return failure;
  }
}
