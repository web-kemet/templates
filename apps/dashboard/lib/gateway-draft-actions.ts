"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { revalidatePath } from "next/cache";
import { admin, requireMerchant } from "./medusa-admin";
export type GatewayDraftFormState = {
  revision: number;
  attempt: number;
  state: "configured" | "disabled";
  notice?: "saved" | "disabled" | "error";
};
const fields = {
  stripe: ["secret_key", "publishable_key", "webhook_secret"],
  iyzico: ["api_key", "secret_key"],
  moyasar: ["secret_key", "publishable_key", "webhook_secret"],
} as const;
export async function saveGatewayDraftAction(
  previous: GatewayDraftFormState,
  form: FormData,
): Promise<GatewayDraftFormState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const gateway = form.get("gateway"),
    environment = form.get("environment"),
    revision = String(form.get("revision") ?? ""),
    operation = form.get("operation") ?? "save";
  const attempt =
    Number.isSafeInteger(previous.attempt) && previous.attempt < 100000
      ? previous.attempt + 1
      : 1;
  const fallback: GatewayDraftFormState = {
    revision: previous.revision,
    attempt,
    state: previous.state,
    notice: "error",
  };
  if (
    typeof gateway !== "string" ||
    !Object.prototype.hasOwnProperty.call(fields, gateway) ||
    !["test", "live"].includes(String(environment)) ||
    !/^[0-9]{1,10}$/.test(revision) ||
    Number(revision) >= 2147483647 ||
    !["save", "disable"].includes(String(operation))
  )
    return fallback;
  const password = form.get("password"),
    mfa = form.get("mfa_code") ?? "";
  if (
    typeof password !== "string" ||
    !password ||
    password.length > 128 ||
    typeof mfa !== "string" ||
    (mfa !== "" && !/^[0-9]{6,8}$/.test(mfa)) ||
    (operation === "disable" && form.get("confirm_disable") !== "yes") ||
    (environment === "live" && form.get("confirm_live") !== "yes")
  )
    return fallback;
  const credentials: Record<string, string> = {};
  if (operation === "save")
    for (const field of fields[gateway as keyof typeof fields]) {
      const value = form.get(field);
      if (typeof value !== "string" || value.length < 8 || value.length > 512)
        return fallback;
      credentials[field] = value;
    }
  try {
    const result = await admin<{
      gateway: string;
      environment: string;
      revision: number;
      state: "configured" | "disabled";
      draft_only: boolean;
      activation_allowed: boolean;
    }>(`/payment-gateways/${gateway}`, {
      environment,
      revision: Number(revision),
      operation,
      password,
      mfa_code: mfa,
      ...(operation === "save"
        ? { credentials }
        : { confirmation: "disable_draft" }),
    });
    if (
      result.gateway !== gateway ||
      result.environment !== environment ||
      result.revision !== Number(revision) + 1 ||
      result.draft_only !== true ||
      result.activation_allowed !== false ||
      result.state !== (operation === "save" ? "configured" : "disabled")
    )
      return fallback;
    revalidatePath(`/${locale}/payments/setup/${gateway}`);
    return {
      revision: result.revision,
      attempt,
      state: result.state,
      notice: operation === "save" ? "saved" : "disabled",
    };
  } catch {
    return fallback;
  }
}
