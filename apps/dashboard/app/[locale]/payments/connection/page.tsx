import { NowpaymentsActivation } from "../../../../components/nowpayments-activation";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
import { MerchantPaymentConnection } from "../../../../components/merchant-payment-connection";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  let draft:
    | {
        revision: number;
        api_key_check?: string;
        provider_probe_available?: boolean;
        credential_present: boolean;
        state: string;
        draft_only: boolean;
        activation_allowed: boolean;
      }
    | undefined;
  try {
    const result = await admin<NonNullable<typeof draft>>(
      "/payment-connection",
    );
    if (
      Number.isSafeInteger(result.revision) &&
      result.revision >= 0 &&
      result.draft_only === true &&
      result.activation_allowed === false
    )
      draft = result;
  } catch {
    /* Configuration/authorization/storage unavailable, not an empty connection. */
  }
  let activation: { revision: number; state: string } | undefined;
  try {
    activation = await admin("/nowpayments-activation");
  } catch {}
  const ar = locale === "ar";
  return (
    <MerchantShell locale={locale} active="payments">
      <h1>
        {ar ? "ربط حساب الدفع — مسودة" : "Payment account connection — draft"}
      </h1>
      <p>
        {ar
          ? activation
            ? "تتوفر أدوات الحساب للاختبار أدناه. هذا ليس اعتماداً للدفع الفعلي."
            : "الدفع غير مفعّل. يتطلب الإصدار قبول ضوابط إتمام الطلب والتحقق من الحساب قبل التفعيل."
          : activation
            ? "Staging account controls are available below. This is not production payment approval."
            : "Payments are not activated. Checkout safeguards and account validation must be accepted before activation."}
      </p>
      {activation && (
        <NowpaymentsActivation
          key={activation.revision}
          locale={locale}
          revision={activation.revision}
          connectionState={activation.state}
        />
      )}
      {!draft ? (
        <p role="status">
          {ar
            ? "حفظ المسودات غير متاح. يتطلب إعداد مخزن الأسرار وصلاحية المالك؛ لا حاجة لإدخال بيانات هنا الآن."
            : "Draft setup unavailable. The vault and explicit owner access must be configured; do not enter credentials here now."}
        </p>
      ) : (
        <>
          <p>
            {draft.credential_present
              ? ar
                ? "توجد بيانات ربط مشفّرة محفوظة، لم يتم التحقق منها."
                : "An encrypted, unverified credential version is stored."
              : ar
                ? "لم تُحفظ بيانات ربط بعد."
                : "No credential version saved yet."}
          </p>
          <p>
            {draft.api_key_check === "merchant_read_confirmed"
              ? ar
                ? "تم تأكيد وصول القراءة مؤخراً فقط؛ لا يُعد تحققاً من IPN أو إذناً بالتفعيل."
                : "Recent merchant read access confirmed only; this is not IPN verification or activation approval."
              : ar
                ? "لا يوجد تأكيد حديث لوصول القراءة باستخدام المفتاح."
                : "No current confirmed API-key merchant read check."}
          </p>
          {["configured", "disabled"].includes(draft.state) ? (
            <MerchantPaymentConnection
              locale={locale}
              revision={draft.revision}
              connectionState={draft.state}
              probeAvailable={draft.provider_probe_available === true}
            />
          ) : (
            <p role="status">
              {ar
                ? "لا يمكن استبدال البيانات في حالة اتصال نشط أو قيد الإيقاف."
                : "Credential replacement is blocked for an active or draining connection."}
            </p>
          )}
        </>
      )}
      <p>
        <a href={`/${locale}/payments`}>
          {ar ? "العودة للمدفوعات" : "Back to payments"}
        </a>
      </p>
    </MerchantShell>
  );
}
