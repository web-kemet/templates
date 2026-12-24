export function MerchantResourceRecovery({
  locale,
  href,
}: {
  locale: "en" | "ar" | "tr";
  href: string;
}) {
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  return (
    <section className="m-panel" role="alert" data-resource-unavailable>
      <h2>
        {t(
          "This page could not be loaded",
          "تعذر تحميل الصفحة",
          "Bu sayfa yüklenemedi",
        )}
      </h2>
      <p>
        {t(
          "Try loading it again. If you just submitted a change, check saved records before submitting again.",
          "حاول التحميل مجددًا. إذا أرسلت تغييرًا للتو فتحقق من السجلات المحفوظة قبل إرساله مرة أخرى.",
          "Yeniden yüklemeyi deneyin. Az önce bir değişiklik gönderdiyseniz yeniden göndermeden önce kayıtlı verileri kontrol edin.",
        )}
      </p>
      <a className="m-button" href={href}>
        {t("Try again", "إعادة المحاولة", "Yeniden dene")}
      </a>
    </section>
  );
}
