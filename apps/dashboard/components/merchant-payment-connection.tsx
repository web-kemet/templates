"use client";
import { useActionState } from "react";
import { saveConnectionDraftAction } from "../lib/payment-connection-actions";
export function MerchantPaymentConnection({
  revision,
  locale,
}: {
  revision: number;
  locale: string;
}) {
  const ar = locale === "ar";
  const [state, action, pending] = useActionState(saveConnectionDraftAction, {
    revision,
    attempt: 0,
  });
  return (
    <section className="m-panel">
      <h2>
        {ar
          ? "حفظ بيانات ربط NOWPayments كمسودة"
          : "Save a NOWPayments connection draft"}
      </h2>
      <p>
        {ar
          ? "تُشفّر البيانات على الخادم ولا تُعرض بعد حفظها. الحفظ لا يتحقق من الحساب ولا يفعّل الدفع. لا تغيّر أسرار حساب البوابة إذا كانت هناك فواتير قائمة."
          : "Credentials are encrypted server-side and never displayed after saving. Saving does not validate the account or enable payments. Do not rotate provider-side secrets while invoices are outstanding."}
      </p>
      <form key={state.attempt} action={action} aria-busy={pending}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="revision" value={state.revision} />
        <label>
          {ar ? "مفتاح API الخاص بحسابك" : "Your account API key"}
          <input
            type="password"
            name="api_key"
            autoComplete="off"
            required
            minLength={16}
            maxLength={256}
            dir="ltr"
          />
        </label>
        <label>
          {ar ? "سر توقيع IPN" : "IPN signing secret"}
          <input
            type="password"
            name="ipn_secret"
            autoComplete="off"
            required
            minLength={32}
            maxLength={512}
            dir="ltr"
          />
        </label>
        <label>
          {ar
            ? "كلمة مرور حساب الموظف للتأكيد"
            : "Staff account password to confirm"}
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            maxLength={128}
            dir="ltr"
          />
        </label>
        <label>
          {ar
            ? "رمز تطبيق المصادقة — إذا كان MFA مفعّلاً"
            : "Authenticator code — if MFA is enabled"}
          <input
            type="password"
            name="mfa_code"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,8}"
            maxLength={8}
            dir="ltr"
          />
        </label>
        <button className="m-button" type="submit" disabled={pending}>
          {pending
            ? ar
              ? "جارٍ الحفظ…"
              : "Saving…"
            : ar
              ? "حفظ مسودة مشفّرة — دون تفعيل"
              : "Save encrypted draft — do not activate"}
        </button>
      </form>
      {state.notice === "saved" && (
        <p role="status">
          {ar
            ? "تم حفظ المسودة المشفّرة. لم يُفعّل الدفع ولم يتم التحقق من بيانات الربط."
            : "Encrypted draft saved. Payments remain disabled and credentials are not verified."}
        </p>
      )}
      {state.notice === "error" && (
        <p role="alert">
          {ar
            ? "تعذّر الحفظ. أعد تحميل الصفحة وتحقق من الصلاحية وكلمة المرور، أو انتظر قبل إعادة المحاولة. لا ترسل الأسرار للدعم."
            : "Could not save. Reload and check owner access/password, or wait before retrying. Do not send secrets to support."}
        </p>
      )}
      <p>
        {ar
          ? "إذا كان MFA مفعّلاً، أدخل رمزاً حديثاً من تطبيق المصادقة مع كلمة المرور في كل محاولة. رموز الاسترداد والطرق الأخرى غير مدعومة هنا."
          : "If MFA is enabled, enter a fresh authenticator-app code with your password for each attempt. Recovery codes and other methods are not supported here."}
      </p>
    </section>
  );
}
