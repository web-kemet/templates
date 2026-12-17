"use client";
import { useActionState } from "react";
import { saveGatewayDraftAction } from "../lib/gateway-draft-actions";
const fields = {
  stripe: ["secret_key", "publishable_key", "webhook_secret"],
  iyzico: ["api_key", "secret_key"],
  moyasar: ["secret_key", "publishable_key", "webhook_secret"],
} as const;
export function MerchantGatewayDraft({
  gateway,
  environment,
  revision,
  connectionState,
  locale,
}: {
  gateway: keyof typeof fields;
  environment: "test" | "live";
  revision: number;
  connectionState: "configured" | "disabled";
  locale: "en" | "ar";
}) {
  const ar = locale === "ar",
    t = (en: string, arabic: string) => (ar ? arabic : en);
  const [state, action, pending] = useActionState(saveGatewayDraftAction, {
    revision,
    attempt: 0,
    state: connectionState,
  });
  const labels = {
    api_key: t("API key", "مفتاح API"),
    secret_key: t("Secret API key", "مفتاح API السري"),
    publishable_key: t("Publishable key", "المفتاح القابل للنشر"),
    webhook_secret: t("Webhook secret", "سر إشعارات الويب"),
  };
  return (
    <section className="m-panel">
      <h2>
        {t("Save encrypted account credentials", "حفظ بيانات الحساب المشفّرة")}
      </h2>
      <p>
        {t(
          "Saving only creates a credential draft. It does not verify the account, register webhooks, enable checkout or replace a selected account. Use the separate sandbox activation controls when installed. Existing sessions keep their original account.",
          "الحفظ ينشئ مسودة بيانات فقط ولا يتحقق من الحساب أو يسجل إشعارات الويب أو يفعّل الدفع أو يستبدل الحساب المحدد. استخدم أدوات تفعيل الاختبار المنفصلة إن كانت مثبتة. تحتفظ الجلسات السابقة بحسابها الأصلي.",
        )}
      </p>
      <p>
        {t("Environment:", "البيئة:")}{" "}
        <strong>
          {environment === "test"
            ? t("Test / sandbox", "اختبار / بيئة تجريبية")
            : t(
                "Live credentials — not activated",
                "بيانات فعلية — غير مفعّلة",
              )}
        </strong>
      </p>
      <p role="status">
        {t("Draft status:", "حالة المسودة:")}{" "}
        {state.state === "configured"
          ? t("Saved, not verified", "محفوظة، غير متحقق منها")
          : t("Disabled", "معطلة")}
      </p>
      {state.notice && (
        <p role={state.notice === "error" ? "alert" : "status"}>
          {state.notice === "saved"
            ? t(
                "Encrypted draft saved. Keys have been cleared from this form. Next: checkout integration and verification are still required before activation.",
                "حُفظت المسودة المشفّرة وأُزيلت المفاتيح من النموذج. التالي: يلزم استكمال التكامل والتحقق قبل التفعيل.",
              )
            : state.notice === "disabled"
              ? t(
                  "Draft disabled. Historical credentials are retained securely for audit; this does not disable an existing deployment-configured gateway.",
                  "عُطّلت المسودة. يحتفظ السجل بالبيانات بأمان للتدقيق؛ هذا لا يعطّل بوابة مُعدّة بإعدادات النشر.",
                )
              : t(
                  "Could not change the draft. Reload for the current revision, verify owner access/password/MFA and retry later. No secret values are returned.",
                  "تعذر تغيير المسودة. أعد تحميل أحدث إصدار وتحقق من صلاحية المالك وكلمة المرور والمصادقة ثم حاول لاحقاً. لا تُعاد قيم الأسرار.",
                )}
        </p>
      )}
      <form key={state.attempt} action={action} aria-busy={pending}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="gateway" value={gateway} />
        <input type="hidden" name="environment" value={environment} />
        <input type="hidden" name="revision" value={state.revision} />
        {fields[gateway].map((field) => (
          <label key={field}>
            {labels[field]}
            <input
              type="password"
              name={field}
              autoComplete="off"
              minLength={8}
              maxLength={512}
              dir="ltr"
            />
          </label>
        ))}
        <p>
          {t(
            "Enter every credential to save or replace a draft. Leave gateway fields blank when disabling. Saved keys are never prefilled. Do not use your provider account password.",
            "أدخل جميع بيانات الربط لحفظ المسودة أو استبدالها. اترك حقول البوابة فارغة عند التعطيل. لا نعيد ملء المفاتيح المحفوظة. لا تستخدم كلمة مرور حساب المزود.",
          )}
        </p>
        <label>
          {t(
            "Your staff account password to confirm",
            "كلمة مرور حساب الموظف للتأكيد",
          )}
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <label>
          {t(
            "Authenticator code, if MFA is enabled",
            "رمز المصادقة إذا كانت مفعّلة",
          )}
          <input
            type="password"
            name="mfa_code"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,8}"
            maxLength={8}
          />
        </label>
        {environment === "live" && (
          <label>
            <input type="checkbox" name="confirm_live" value="yes" required />
            {t(
              "I am saving live account credentials as an inactive draft, not enabling live checkout.",
              "أحفظ بيانات حساب فعلية كمسودة غير نشطة ولا أفعّل الدفع الفعلي.",
            )}
          </label>
        )}
        <button type="submit" name="operation" value="save" disabled={pending}>
          {t(
            "Save encrypted draft — no activation",
            "حفظ مسودة مشفّرة — دون تفعيل",
          )}
        </button>
        <hr />
        <label>
          <input type="checkbox" name="confirm_disable" value="yes" />
          {t(
            "I confirm disabling this stored draft only.",
            "أؤكد تعطيل هذه المسودة المحفوظة فقط.",
          )}
        </label>
        <button
          type="submit"
          name="operation"
          value="disable"
          disabled={pending || state.state !== "configured"}
        >
          {t("Disable draft", "تعطيل المسودة")}
        </button>
      </form>
    </section>
  );
}
