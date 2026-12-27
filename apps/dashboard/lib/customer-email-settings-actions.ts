"use server";
import { merchantLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
import {
  parseEmailSettings,
  type EmailSettingsState,
} from "./customer-email-settings-state";
export async function changeCustomerEmail(
  previous: EmailSettingsState,
  form: FormData,
): Promise<EmailSettingsState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const attempt =
    Number.isSafeInteger(previous.attempt) && previous.attempt < 100000
      ? previous.attempt + 1
      : 1;
  const failed: EmailSettingsState = {
    settings: previous.settings,
    attempt,
    notice: "error",
  };
  if (previous.notice === "error") return failed;
  try {
    const revision = String(form.get("revision") ?? "");
    const operation = String(form.get("operation"));
    if (
      !/^\d{1,9}$/.test(revision) ||
      !["save", "check", "activate", "disable"].includes(operation) ||
      form.get("confirm") !== "yes"
    )
      throw Error();
    const password = form.get("password");
    const mfa = form.get("mfa_code") ?? "";
    if (
      typeof password !== "string" ||
      !password ||
      password.length > 128 ||
      typeof mfa !== "string" ||
      (mfa !== "" && !/^\d{6,8}$/.test(mfa))
    )
      throw Error();
    const result = parseEmailSettings(
      await admin("/customer-email-settings", {
        operation,
        revision: Number(revision),
        password,
        mfa_code: mfa,
        confirm: true,
        ...(operation === "save"
          ? {
              provider: form.get("provider"),
              sender: form.get("sender"),
              api_key: form.get("api_key"),
            }
          : {}),
      }),
    );
    if (
      result.revision !== Number(revision) + 1 ||
      result.state !==
        (
          {
            save: "configured",
            check: "checked",
            activate: "active",
            disable: "disabled",
          } as Record<string, string>
        )[operation]
    )
      throw Error();
    revalidatePath(`/${locale}/settings/email`);
    return {
      settings: result,
      attempt,
      notice: (
        {
          save: "saved",
          check: "checked",
          activate: "activated",
          disable: "disabled",
        } as const
      )[operation as "save" | "check" | "activate" | "disable"],
    };
  } catch {
    return failed;
  }
}
