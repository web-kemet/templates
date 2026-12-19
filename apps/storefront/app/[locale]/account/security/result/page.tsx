import { notFound } from "next/navigation";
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
  const changed = (await searchParams).result === "changed";
  return (
    <main>
      <h1>{t("Sign in again", "سجّل الدخول مجددًا", "Yeniden giriş yapın")}</h1>
      <p role="status">
        {changed
          ? t(
              "Password changed. Your previous sessions have been revoked.",
              "تم تغيير كلمة المرور وإلغاء الجلسات السابقة.",
              "Parola değiştirildi. Önceki oturumlarınız iptal edildi.",
            )
          : t(
              "Change not confirmed. Try signing in with your new password first, then your old password, or use password recovery. Do not repeatedly resubmit.",
              "لم يتم تأكيد التغيير. جرّب الدخول بكلمة المرور الجديدة أولاً ثم القديمة، أو استخدم استعادة كلمة المرور. لا تكرر الإرسال.",
              "Değişiklik doğrulanamadı. Önce yeni, sonra eski parolanızla giriş yapmayı deneyin veya parola kurtarmayı kullanın. Tekrar tekrar göndermeyin.",
            )}
      </p>
      <a href={`/${locale}/account?view=login`}>
        {t("Sign in", "تسجيل الدخول", "Giriş yap")}
      </a>
    </main>
  );
}
