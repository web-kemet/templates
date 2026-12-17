"use client";
import { useActionState } from "react";
import { nowpaymentsActivationAction } from "../lib/nowpayments-activation-actions";
export function NowpaymentsActivation({
  locale,
  revision,
  connectionState,
}: {
  locale: "en" | "ar";
  revision: number;
  connectionState: string;
}) {
  const [state, action, pending] = useActionState(nowpaymentsActivationAction, {
      revision,
      attempt: 0,
    }),
    t = (en: string, ar: string) => (locale === "ar" ? ar : en);
  return (
    <section className="m-panel">
      <h2>
        {t(
          "NOWPayments — isolated staging activation",
          "NOWPayments — تفعيل الاختبار المعزول",
        )}
      </h2>
      <p>
        {t("Connection state:", "حالة الربط:")}{" "}
        <strong>{connectionState}</strong>
      </p>
      <p>
        {t(
          "This uses the external provider's real API, not a sandbox. Use only an isolated approved staging account. Merchant read access is not legal, asset/network or IPN approval. Crypto checkout is unavailable for shipping to Türkiye.",
          "يستخدم هذا واجهة المزود الفعلية وليس بيئة وهمية. استخدم حساب اختبار معزولاً ومعتمداً فقط. قراءة الحساب ليست اعتماداً قانونياً أو اعتماداً للشبكة أو IPN. الدفع بالعملات المشفرة غير متاح للشحن إلى تركيا.",
        )}
      </p>
      <p>
        {t(
          "Save and verify your account above, disable any conventional gateway, then enable. Stop new invoices to drain existing obligations before switching accounts. Uncertain/expired invoices require operator review; they are never automatically replaced. Existing invoices can still settle while draining.",
          "احفظ حسابك وتحقق منه أعلاه وعطّل البوابة التقليدية ثم فعّل. أوقف الفواتير الجديدة لتصفية الالتزامات قبل تبديل الحساب. الفواتير المجهولة أو المنتهية تتطلب مراجعة ولا تُستبدل تلقائياً. يمكن تسوية الفواتير السابقة أثناء التصفية.",
        )}
      </p>
      {state.notice && (
        <p role="status">
          {state.notice === "changed"
            ? t(
                "Connection change confirmed. Existing payment obligations are preserved.",
                "تم تأكيد التغيير مع الحفاظ على التزامات الدفع السابقة.",
              )
            : t(
                "No change confirmed. Reload and check owner verification, revisions and outstanding obligations.",
                "لم يُؤكد التغيير. أعد التحميل وتحقق من المالك والإصدارات والالتزامات المعلقة.",
              )}
        </p>
      )}
      <form key={state.attempt} action={action}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="revision" value={state.revision} />
        <label>
          {t("Staff password", "كلمة مرور الموظف")}
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <label>
          {t("MFA code if enabled", "رمز المصادقة إن كانت مفعلة")}
          <input
            name="mfa_code"
            type="password"
            autoComplete="one-time-code"
            pattern="[0-9]{6,8}"
            maxLength={8}
          />
        </label>
        <label>
          <input name="confirmation" type="checkbox" required value="yes" />
          {t(
            "I confirm isolated staging use and understand that stopping new invoices does not cancel existing payments.",
            "أؤكد الاستخدام المعزول وأفهم أن إيقاف الفواتير الجديدة لا يلغي الدفعات السابقة.",
          )}
        </label>
        <button
          disabled={pending || connectionState !== "configured"}
          name="operation"
          value="enable"
        >
          {t("Enable saved crypto account", "تفعيل حساب الدفع المشفّر")}
        </button>
        <button
          disabled={pending || connectionState !== "enabled"}
          name="operation"
          value="start_drain"
        >
          {t(
            "Stop NEW invoices / start drain",
            "إيقاف الفواتير الجديدة وبدء التصفية",
          )}
        </button>
        <button
          disabled={pending || connectionState !== "draining"}
          name="operation"
          value="finish_drain"
        >
          {t(
            "Finish drain after obligations cleared",
            "إنهاء التصفية بعد إغلاق الالتزامات",
          )}
        </button>
      </form>
    </section>
  );
}
