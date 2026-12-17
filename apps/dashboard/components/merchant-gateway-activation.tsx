"use client";
import { useActionState } from "react";
import { merchantSelectionAction } from "../lib/merchant-selection-actions";
export function MerchantGatewayActivation({
  locale,
  gateway,
  draftRevision,
  revision,
  selected,
  verification,
}: {
  locale: "en" | "ar";
  gateway: string;
  draftRevision: number;
  revision: number;
  selected: string | null;
  verification: string;
}) {
  const ar = locale === "ar",
    [state, action, pending] = useActionState(merchantSelectionAction, {
      revision,
      attempt: 0,
    });
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  return (
    <section className="m-panel">
      <h2>{t("Merchant sandbox checkout", "الدفع التجريبي بحساب التاجر")}</h2>
      <p>
        {t("Selected gateway:", "البوابة المحددة:")}{" "}
        <strong>
          {selected ||
            t("None — new checkouts disabled", "لا توجد — الدفع الجديد معطل")}
        </strong>
      </p>
      <p>
        {t("Account read check:", "فحص قراءة الحساب:")} {verification}
      </p>
      <p>
        {t(
          "Verify saved test credentials, then explicitly enable this gateway for NEW test checkouts. Saving/replacing a draft alone never switches the active account. Disabling stops new sessions, not existing payments/refunds. No merchant key edits or redeploy are needed after installation.",
          "تحقق من بيانات الاختبار المحفوظة ثم فعّل البوابة صراحة لعمليات الدفع التجريبية الجديدة. حفظ المسودة أو استبدالها لا يبدل الحساب النشط. التعطيل يمنع الجلسات الجديدة ولا يلغي الدفعات والاستردادات السابقة. لا يلزم تعديل مفاتيح النشر أو إعادة النشر بعد التثبيت.",
        )}
      </p>
      <p>
        {t(
          "Read access is not proof of payment readiness, matching publishable keys, domain/webhook setup or wallet approval. These remain separate merchant/provider checks. Live conventional checkout remains blocked. NOWPayments has separate isolated-staging controls when installed.",
          "صلاحية القراءة لا تثبت جاهزية الدفع أو تطابق المفاتيح العامة أو إعداد النطاق والإشعارات أو اعتماد المحافظ. تظل هذه فحوصاً منفصلة. الدفع الفعلي للبوابات التقليدية محظور. تتوفر أدوات منفصلة لاختبار NOWPayments المعزول عند تثبيتها.",
        )}
      </p>
      {state.notice && (
        <p role={state.notice === "error" ? "alert" : "status"}>
          {state.notice === "error"
            ? t(
                "No change confirmed. Reload current revisions and verify owner/password/MFA, saved test credentials and fresh account read. Never repeat an uncertain payment.",
                "لم يُؤكد التغيير. أعد تحميل الإصدارات وتحقق من المالك وكلمة المرور والمصادقة وبيانات الاختبار وفحص القراءة الحديث. لا تكرر دفعة مجهولة النتيجة.",
              )
            : state.notice === "verified"
              ? t(
                  "Account read confirmed. Review gateway prerequisites before enabling sandbox checkout.",
                  "تم تأكيد قراءة الحساب. راجع متطلبات البوابة قبل تفعيل الدفع التجريبي.",
                )
              : state.notice === "enabled"
                ? t(
                    "Sandbox gateway selected. Existing sessions retain their original account.",
                    "تم اختيار البوابة التجريبية. تحتفظ الجلسات السابقة بحسابها الأصلي.",
                  )
                : t(
                    "New merchant checkouts disabled. Existing obligations remain recoverable.",
                    "تم تعطيل الدفعات الجديدة. تبقى التزامات الدفع السابقة قابلة للمتابعة.",
                  )}
        </p>
      )}
      <form key={state.attempt} action={action}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="gateway" value={gateway} />
        <input type="hidden" name="draft_revision" value={draftRevision} />
        <input type="hidden" name="revision" value={state.revision} />
        <label>
          {t("Your staff password", "كلمة مرور الموظف")}
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <label>
          {t("Authenticator code if enabled", "رمز المصادقة إن كانت مفعلة")}
          <input
            name="mfa_code"
            type="password"
            autoComplete="one-time-code"
            pattern="[0-9]{6,8}"
            maxLength={8}
          />
        </label>
        <label>
          <input type="checkbox" name="confirm_checkout" value="yes" />
          {t(
            "I understand this changes NEW sandbox checkouts only and does not cancel existing payment obligations.",
            "أفهم أن هذا يغير الدفعات التجريبية الجديدة فقط ولا يلغي التزامات الدفع السابقة.",
          )}
        </label>
        <button
          name="operation"
          value="verify"
          disabled={pending || draftRevision < 1}
        >
          {t("1. Verify account read", "١. التحقق من قراءة الحساب")}
        </button>
        <button
          name="operation"
          value="enable"
          disabled={pending || draftRevision < 1}
        >
          {t("2. Enable this sandbox gateway", "٢. تفعيل البوابة التجريبية")}
        </button>
        <button name="operation" value="disable" disabled={pending}>
          {t("Disable NEW merchant checkouts", "تعطيل الدفعات الجديدة")}
        </button>
      </form>
    </section>
  );
}
