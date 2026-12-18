"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
export type MerchantSelectionState = {
  notice?: "verified" | "enabled" | "disabled" | "error";
  revision: number;
  attempt: number;
};
export async function merchantSelectionAction(
  previous: MerchantSelectionState,
  form: FormData,
): Promise<MerchantSelectionState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const fallback = {
    ...previous,
    attempt: previous.attempt + 1,
    notice: "error" as const,
  };
  const operation = form.get("operation"),
    gateway = form.get("gateway"),
    password = form.get("password"),
    mfa = form.get("mfa_code") || "",
    revision = String(form.get("revision") || ""),
    draftRevision = String(form.get("draft_revision") || "");
  if (
    !["verify", "enable", "disable"].includes(String(operation)) ||
    !["stripe", "iyzico", "moyasar"].includes(String(gateway)) ||
    typeof password !== "string" ||
    !password ||
    password.length > 128 ||
    typeof mfa !== "string" ||
    (mfa !== "" && !/^[0-9]{6,8}$/.test(mfa)) ||
    !/^[0-9]{1,10}$/.test(revision) ||
    !/^[0-9]{1,10}$/.test(draftRevision) ||
    (operation !== "verify" && form.get("confirm_checkout") !== "yes")
  )
    return fallback;
  try {
    const result = await admin<{
      revision?: number;
      result?: string;
      state?: string;
    }>("/merchant-payment-selection", {
      operation,
      password,
      mfa_code: mfa,
      ...(operation !== "disable"
        ? { gateway, draft_revision: Number(draftRevision) }
        : {}),
      ...(operation !== "verify"
        ? {
            revision: Number(revision),
            confirmation:
              operation === "enable"
                ? "enable_test_checkout"
                : "disable_new_checkouts",
          }
        : {}),
    });
    if (operation === "verify" && result.result !== "read_confirmed")
      return fallback;
    if (
      operation !== "verify" &&
      (!Number.isSafeInteger(result.revision) ||
        result.revision !== Number(revision) + 1 ||
        result.state !== (operation === "enable" ? "enabled" : "disabled"))
    )
      return fallback;
    revalidatePath(`/${locale}/payments/setup/${gateway}`);
    return {
      revision: result.revision ?? previous.revision,
      attempt: previous.attempt + 1,
      notice:
        operation === "verify"
          ? "verified"
          : operation === "enable"
            ? "enabled"
            : "disabled",
    };
  } catch {
    return fallback;
  }
}
