"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { admin, requireMerchant } from "./medusa-admin";
export async function recoverPaymentInvoice(form: FormData) {
  const locale = form.get("locale") === "ar" ? "ar" : "en";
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
      await admin("/payment-activity/recover", {
        attempt_id: attempt,
        payment_id: payment,
        revision,
        confirm: true,
      });
      notice = "recovered";
    } catch {}
  }
  revalidatePath(`/${locale}/payments/activity`);
  redirect(`/${locale}/payments/activity?notice=${notice}`);
}
