"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
export type MerchantSelectionState = {
  notice?: "verified" | "enabled" | "rotated" | "disabled" | "error";
  revision: number;
  attempt: number;
  selectedGateway?: string | null;
  checkoutState?: "enabled" | "disabled";
  activeDraftRevision?: number | null;
  currentSaved?: boolean;
  rotationAvailable?: boolean;
  verificationFresh?: boolean;
  cooldownSeconds?: number;
};
export async function merchantSelectionAction(
  previous: MerchantSelectionState,
  form: FormData,
): Promise<MerchantSelectionState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const fallback = {
    ...previous,
    attempt:
      Number.isSafeInteger(previous.attempt) && previous.attempt < 100000
        ? previous.attempt + 1
        : 1,
    notice: "error" as const,
  };
  if (previous.notice === "error") return fallback;
  const operation = form.get("operation"),
    gateway = form.get("gateway"),
    password = form.get("password"),
    mfa = form.get("mfa_code") || "",
    revision = String(form.get("revision") || ""),
    draftRevision = String(form.get("draft_revision") || "");
  if (
    !["verify", "enable", "rotate", "disable"].includes(String(operation)) ||
    !["stripe", "iyzico", "moyasar"].includes(String(gateway)) ||
    typeof password !== "string" ||
    !password ||
    password.length > 128 ||
    typeof mfa !== "string" ||
    (mfa !== "" && !/^[0-9]{6,8}$/.test(mfa)) ||
    !/^[0-9]{1,10}$/.test(revision) ||
    !/^[0-9]{1,10}$/.test(draftRevision) ||
    Number(revision) !== previous.revision ||
    Number(revision) >= 2147483647 ||
    Number(draftRevision) >= 2147483647 ||
    (operation !== "disable" && Number(draftRevision) < 1) ||
    (operation !== "verify" && form.get("confirm_checkout") !== "yes")
  )
    return fallback;
  try {
    const result = await admin<{
      revision?: number;
      result?: string;
      state?: string;
      gateway?: string | null;
      environment?: string;
      scope?: string;
      mode?: string;
      selected_draft_revision?: number | null;
      saved_credentials_in_use?: boolean;
      rotation_available?: boolean;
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
                : operation === "rotate"
                  ? "rotate_test_checkout_credentials"
                  : "disable_new_checkouts",
          }
        : {}),
    });
    if (
      operation === "verify" &&
      (result.result !== "read_confirmed" ||
        result.environment !== "test" ||
        result.gateway !== gateway ||
        result.scope !== "account_read_only")
    )
      return fallback;
    if (
      operation !== "verify" &&
      (!Number.isSafeInteger(result.revision) ||
        result.revision !== Number(revision) + 1 ||
        result.state !== (operation === "disable" ? "disabled" : "enabled") ||
        result.environment !== "test" ||
        result.mode !== "test" ||
        result.scope !== "merchant_checkout" ||
        (result.gateway !== null &&
          !["stripe", "iyzico", "moyasar"].includes(String(result.gateway))) ||
        (operation !== "disable" && result.gateway !== gateway) ||
        (result.selected_draft_revision !== null &&
          (!Number.isSafeInteger(result.selected_draft_revision) ||
            Number(result.selected_draft_revision) < 1)) ||
        typeof result.saved_credentials_in_use !== "boolean" ||
        typeof result.rotation_available !== "boolean")
    )
      return fallback;
    revalidatePath(`/${locale}/payments/setup/${gateway}`);
    return {
      ...previous,
      ...(operation === "verify"
        ? { verificationFresh: true }
        : {
            selectedGateway: result.gateway,
            checkoutState: result.state as "enabled" | "disabled",
            activeDraftRevision: result.selected_draft_revision,
            currentSaved: result.saved_credentials_in_use,
            rotationAvailable: result.rotation_available,
          }),
      cooldownSeconds: 60,
      revision: result.revision ?? previous.revision,
      attempt: fallback.attempt,
      notice:
        operation === "verify"
          ? "verified"
          : operation === "enable"
            ? "enabled"
            : operation === "rotate"
              ? "rotated"
              : "disabled",
    };
  } catch {
    return fallback;
  }
}
