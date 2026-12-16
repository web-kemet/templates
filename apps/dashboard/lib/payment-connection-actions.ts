"use server";
import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
export type ConnectionDraftState = {
  revision: number;
  attempt: number;
  notice?: "saved" | "error";
};
export async function saveConnectionDraftAction(
  previous: ConnectionDraftState,
  form: FormData,
): Promise<ConnectionDraftState> {
  const locale = form.get("locale") === "ar" ? "ar" : "en";
  await requireMerchant(locale);
  const revision = String(form.get("revision") || "");
  const api = form.get("api_key"),
    ipn = form.get("ipn_secret"),
    password = form.get("password");
  const mfaCode = form.get("mfa_code") ?? "";
  const attempt =
    Number.isSafeInteger(previous.attempt) && previous.attempt < 100000
      ? previous.attempt + 1
      : 1;
  const fallback = {
    revision: /^[0-9]{1,15}$/.test(revision) ? Number(revision) : 0,
    attempt,
    notice: "error" as const,
  };
  if (
    !/^[0-9]{1,15}$/.test(revision) ||
    typeof api !== "string" ||
    api.length > 256 ||
    typeof ipn !== "string" ||
    ipn.length > 512 ||
    typeof password !== "string" ||
    password.length > 128 ||
    typeof mfaCode !== "string" ||
    (mfaCode !== "" && !/^[0-9]{6,8}$/.test(mfaCode))
  )
    return fallback;
  try {
    const result = await admin<{
      revision: number;
      activation_allowed: false;
      draft_only: true;
    }>("/payment-connection", {
      revision: Number(revision),
      api_key: api,
      ipn_secret: ipn,
      password,
      mfa_code: mfaCode,
    });
    if (
      !Number.isSafeInteger(result.revision) ||
      result.revision !== Number(revision) + 1 ||
      result.activation_allowed !== false ||
      result.draft_only !== true
    )
      return fallback;
    revalidatePath(`/${locale}/payments/connection`);
    return { revision: result.revision, attempt, notice: "saved" };
  } catch {
    return fallback;
  }
}
