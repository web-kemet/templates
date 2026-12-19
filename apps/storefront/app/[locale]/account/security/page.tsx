import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { currentCustomer, customerToken } from "../../../../lib/customer";
import { store } from "../../../../lib/commerce";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { locale } = await params;
  if (!["en", "ar"].includes(locale)) notFound();
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  if (!(await currentCustomer())) redirect(`/${locale}/account?view=login`);

  async function change(form: FormData) {
    "use server";
    let success = false;
    try {
      const current_password = form.get("current_password"),
        new_password = form.get("new_password");
      if (
        typeof current_password !== "string" ||
        typeof new_password !== "string" ||
        new_password !== form.get("confirm_password")
      )
        throw Error();
      await store(
        "/customer-password",
        {
          current_password,
          new_password,
          mfa_code: String(form.get("mfa_code") || ""),
        },
        "POST",
        await customerToken(),
      );
      success = true;
    } catch {}
    (await cookies()).delete("bubbles-customer");
    redirect(
      `/${locale}/account/security/result?result=${success ? "changed" : "uncertain"}`,
    );
  }
  const content = (
    <section className="f-panel">
      <h1>{t("Change password", "تغيير كلمة المرور", "Parola değiştir")}</h1>
      <p>
        {t(
          "Your email address cannot be changed here. After submitting, sign in again. If the response is uncertain, try your new password first, then your old password or password recovery.",
          "لا يمكن تغيير البريد هنا. سجّل الدخول مجددًا بعد الإرسال. إذا كانت النتيجة غير مؤكدة، جرّب كلمة المرور الجديدة أولاً ثم القديمة أو استعادة كلمة المرور.",
          "E-posta adresiniz burada değiştirilemez. Gönderdikten sonra yeniden giriş yapın. Sonuç belirsizse önce yeni, ardından eski parolanızı veya parola kurtarmayı deneyin.",
        )}
      </p>
      <form action={change} className="f-address">
        {[
          [
            "current_password",
            t("Current password", "كلمة المرور الحالية", "Mevcut parola"),
            "current-password",
          ],
          [
            "new_password",
            t("New password", "كلمة المرور الجديدة", "Yeni parola"),
            "new-password",
          ],
          [
            "confirm_password",
            t(
              "Confirm new password",
              "تأكيد كلمة المرور الجديدة",
              "Yeni parolayı doğrulayın",
            ),
            "new-password",
          ],
        ].map(([name, label, complete]) => (
          <label key={name}>
            {label}
            <input
              name={name}
              type="password"
              autoComplete={complete}
              required
              minLength={name === "current_password" ? 1 : 12}
              maxLength={128}
            />
          </label>
        ))}
        <p>
          {t(
            "Use 12–128 characters for your new password.",
            "استخدم من 12 إلى 128 حرفًا لكلمة المرور الجديدة.",
            "Yeni parolanız için 12–128 karakter kullanın.",
          )}
        </p>
        <label>
          {t(
            "Authenticator code (if enabled)",
            "رمز تطبيق المصادقة (إذا كان مفعلاً)",
            "Doğrulayıcı kodu (etkinse)",
          )}
          <input
            name="mfa_code"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,8}"
            maxLength={8}
          />
        </label>
        <button type="submit" className="f-btn">
          {t(
            "Change password and sign out",
            "تغيير كلمة المرور وتسجيل الخروج",
            "Parolayı değiştir ve çıkış yap",
          )}
        </button>
      </form>
    </section>
  );
  return <main className="f-wrap">{content}</main>;
}
