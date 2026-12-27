"use server";
import { merchantLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
import {
  parseGatewayAccountCheck,
  type GatewayAccountCheckState,
} from "./gateway-account-check-state";
export async function checkGatewayAccount(
  previous: GatewayAccountCheckState,
  form: FormData,
): Promise<GatewayAccountCheckState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const failed: GatewayAccountCheckState = {
    status: previous.status,
    attempt:
      Number.isSafeInteger(previous.attempt) && previous.attempt < 100000
        ? previous.attempt + 1
        : 1,
    notice: "error",
  };
  if (previous.notice === "error") return failed;
  try {
    const gateway = form.get("gateway"),
      environment = form.get("environment"),
      revision = String(form.get("draft_revision") ?? ""),
      password = form.get("password"),
      mfa = form.get("mfa_code") ?? "";
    if (
      typeof gateway !== "string" ||
      !["stripe", "iyzico", "moyasar"].includes(gateway) ||
      typeof environment !== "string" ||
      !["test", "live"].includes(environment) ||
      !/^\d{1,10}$/.test(revision) ||
      Number(revision) < 1 ||
      Number(revision) >= 2147483647 ||
      typeof password !== "string" ||
      !password ||
      password.length > 128 ||
      typeof mfa !== "string" ||
      (mfa !== "" && !/^\d{6,8}$/.test(mfa)) ||
      form.get("confirm_account_read") !== "yes"
    )
      throw Error();
    const status = parseGatewayAccountCheck(
      await admin(`/payment-gateways/${gateway}/check`, {
        environment,
        draft_revision: Number(revision),
        password,
        mfa_code: mfa,
        confirmation: "check_account_read_only",
      }),
    );
    if (
      status.gateway !== gateway ||
      status.environment !== environment ||
      status.draft_revision !== Number(revision) ||
      !status.configured
    )
      throw Error();
    revalidatePath(`/${locale}/payments/setup/${gateway}`);
    return { status, attempt: failed.attempt, notice: "checked" };
  } catch {
    return failed;
  }
}
