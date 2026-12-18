"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { admin, requireMerchant } from "./medusa-admin";
export async function recoverPaymentInvoice(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  let notice = "recovery_error";
  const attempt = form.get("attempt_id");
  const payment = form.get("payment_id");
  const revision = form.get("revision");
  if (
    typeof attempt === "string" &&
    /^gat_[a-f0-9]{64}$/.test(attempt) &&
    typeof payment === "string" &&
    /^[1-9][0-9]{0,39}$/.test(payment) &&
    typeof revision === "string" &&
    /^[a-f0-9]{64}$/.test(revision) &&
    form.get("confirm") === "on"
  ) {
    try {
      const merchant = form.get("merchant_recovery") === "yes";
      const password = form.get("password"),
        mfa = form.get("mfa_code") || "";
      if (
        merchant &&
        (typeof password !== "string" ||
          !password ||
          password.length > 128 ||
          typeof mfa !== "string" ||
          (mfa !== "" && !/^[0-9]{6,8}$/.test(mfa)))
      )
        throw Error("Owner confirmation required");
      await admin(
        merchant
          ? "/nowpayments-activation/recover"
          : "/payment-activity/recover",
        {
          attempt_id: attempt,
          payment_id: payment,
          revision,
          ...(merchant
            ? {
                password,
                mfa_code: mfa,
                confirmation: "verify_existing_payment_only",
              }
            : { confirm: true }),
        },
      );
      notice = "recovered";
    } catch {}
  }
  revalidatePath(`/${locale}/payments/activity`);
  redirect(`/${locale}/payments/activity?notice=${notice}`);
}
