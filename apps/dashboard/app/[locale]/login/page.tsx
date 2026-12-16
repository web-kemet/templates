import { MerchantCookieProbe } from "../../../components/merchant-cookie-probe";
import { redirect, notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { currentMerchant } from "../../../lib/medusa-admin";
import { MerchantSubmit } from "../../../components/merchant-submit";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await currentMerchant();
  if (user) redirect(`/${locale}`);
  const query = await searchParams;
  const ar = locale === "ar";
  return (
    <main className="m-login">
      <div className="m-login-language">
        <a href={`?lang=${ar ? "en" : "ar"}`} lang={ar ? "en" : "ar"}>
          {ar ? "English" : "العربية"}
        </a>
      </div>
      <div className="m-panel">
        <a className="m-brand" href={`/${locale}`} dir="ltr">
          bubbles.
        </a>
        <h1>{ar ? "دخول التاجر" : "Merchant sign in"}</h1>
        <p>
          {ar
            ? "استخدم حساب موظف Medusa. حسابات العملاء لا تمنح صلاحية الإدارة."
            : "Use a Medusa staff account. Customer accounts do not grant merchant access."}
        </p>
        {query.reason === "session" && (
          <p role="status" className="m-notice">
            {ar
              ? "سجّل الدخول للمتابعة. إذا فشل فحص ملفات الجلسة أدناه، فلن تتمكن هذه المعاينة من الاحتفاظ بتسجيل الدخول. لا حاجة لإعادة إنشاء الحساب."
              : "Sign in to continue. If the session-cookie diagnostic below fails, this preview cannot retain sign-in. You do not need to recreate your account."}
          </p>
        )}
        {query.error === "cookie" && (
          <p role="alert" className="m-notice">
            {ar
              ? "نجح التحقق من الحساب، لكن ملف الجلسة لم يصل في الطلب التالي. لم تُفتح لوحة الإدارة. يلزم مسار وصول يدعم ملفات الجلسة، وليس تغيير كلمة المرور."
              : "Your account was verified, but the next browser request did not return the session cookie. The dashboard was not opened. A cookie-preserving preview or deployment is required; changing your password will not fix this transport failure."}
          </p>
        )}
        {query.error && query.error !== "cookie" && (
          <p role="alert" className="m-notice">
            {ar
              ? "تعذّر تسجيل الدخول. تحقّق من التفاصيل أو حاول لاحقًا."
              : "Could not sign in. Check your details or try again later."}
          </p>
        )}
        {query.signedout && (
          <p role="status" className="m-notice">
            {ar ? "تم تسجيل الخروج." : "You have signed out."}
          </p>
        )}
        {process.env.MERCHANT_AUTH_DIAGNOSTICS === "true" && (
          <MerchantCookieProbe ar={ar} />
        )}
        <form action="/api/merchant/login" method="post">
          <input type="hidden" name="locale" value={locale} />
          <label>
            {ar ? "البريد الإلكتروني" : "Email address"}
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              maxLength={254}
              dir="ltr"
            />
          </label>
          <label>
            {ar ? "كلمة المرور" : "Password"}
            <input
              name="password"
              type="password"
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
              name="mfa_code"
              type="password"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6,8}"
              maxLength={8}
              dir="ltr"
            />
          </label>
          <p>
            {ar
              ? "اترك الرمز فارغاً إذا لم تفعّل MFA. رموز الاسترداد غير مدعومة في هذه الواجهة بعد."
              : "Leave the code blank if MFA is not enabled. Recovery-code login is not supported in this interface yet."}
          </p>
          <MerchantSubmit>{ar ? "تسجيل الدخول" : "Sign in"}</MerchantSubmit>
        </form>
        <p className="m-help">
          {process.env.MERCHANT_AUTH_EMAIL_ENABLED === "true" ? (
            <a href={`/${locale}/forgot-password`}>
              {ar ? "نسيت كلمة المرور؟" : "Forgot your password?"}
            </a>
          ) : ar ? (
            "استعادة كلمة المرور متاحة بعد إعداد إرسال البريد."
          ) : (
            "Password recovery becomes available when email delivery is configured."
          )}
        </p>
      </div>
    </main>
  );
}
