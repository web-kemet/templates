"use server";
import { merchantLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "./medusa-admin";
export type MoyasarChallengeState = {
  attempt: number;
  error?: boolean;
  code?: string;
  webhook_id?: string;
  expires_at?: string;
};
export async function revealMoyasarCode(
  previous: MoyasarChallengeState,
  form: FormData,
): Promise<MoyasarChallengeState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const clear = {
    attempt: Number.isSafeInteger(previous.attempt) ? previous.attempt + 1 : 1,
  };
  const password = form.get("password"),
    mfa = form.get("mfa_code") || "",
    event = form.get("event_id");
  if (
    typeof password !== "string" ||
    !password ||
    password.length > 128 ||
    typeof mfa !== "string" ||
    (mfa !== "" && !/^\d{6,8}$/.test(mfa)) ||
    typeof event !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(event)
  )
    return { ...clear, error: true };
  try {
    const result = await admin<{
      code: string;
      webhook_id: string;
      expires_at: string;
    }>("/moyasar-webhook-onboarding", {
      password,
      mfa_code: mfa,
      event_id: event,
    });
    if (
      !/^\d{6}$/.test(result.code) ||
      !/^[a-f0-9-]{36}$/i.test(result.webhook_id) ||
      !Number.isFinite(Date.parse(result.expires_at)) ||
      Date.parse(result.expires_at) <= Date.now()
    )
      throw Error();
    return { ...clear, ...result };
  } catch {
    return { ...clear, error: true };
  }
}
