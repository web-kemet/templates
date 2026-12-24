type Locale = "en" | "ar" | "tr";
export function MerchantListFeedback({
  locale,
  kind,
  resource,
  href,
}: {
  locale: Locale;
  kind: "error" | "empty" | "filtered" | "page";
  resource: "products" | "customers" | "discounts" | "articles";
  href: string;
}) {
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const title =
    kind === "error"
      ? t(
          "The list could not be loaded",
          "تعذر تحميل القائمة",
          "Liste yüklenemedi",
        )
      : kind === "page"
        ? t(
            "There are no records on this page",
            "لا توجد سجلات في هذه الصفحة",
            "Bu sayfada kayıt yok",
          )
        : kind === "filtered"
          ? t(
              "No matching results",
              "لا توجد نتائج مطابقة",
              "Eşleşen sonuç bulunamadı",
            )
          : resource === "articles"
            ? t("No articles yet", "لا توجد مقالات بعد", "Henüz makale yok")
            : resource === "discounts"
              ? t("No discounts yet", "لا توجد خصومات بعد", "Henüz indirim yok")
              : resource === "products"
                ? t("No products yet", "لا توجد منتجات بعد", "Henüz ürün yok")
                : t(
                    "No customers yet",
                    "لا يوجد عملاء بعد",
                    "Henüz müşteri yok",
                  );
  const detail =
    kind === "error"
      ? resource === "articles"
        ? t(
            "Try loading the list again. If you just created or changed an article, check saved articles before retrying.",
            "حاول تحميل القائمة مجددًا. إذا أنشأت مقالاً أو عدلته للتو، تحقق من المقالات المحفوظة قبل المحاولة مجددًا.",
            "Listeyi yeniden yüklemeyi deneyin. Az önce makale oluşturduysanız veya değiştirdiyseniz yeniden denemeden önce kayıtlı makaleleri kontrol edin.",
          )
        : resource === "discounts"
          ? t(
              "Try loading the list again. If you just submitted a change, check the saved discounts before submitting it again.",
              "حاول تحميل القائمة مجددًا. إذا أرسلت تغييرًا للتو، تحقق من الخصومات المحفوظة قبل إرساله مجددًا.",
              "Listeyi yeniden yüklemeyi deneyin. Az önce bir değişiklik gönderdiyseniz yeniden göndermeden önce kayıtlı indirimleri kontrol edin.",
            )
          : t(
              "Try loading the list again. Your saved records have not been changed.",
              "حاول تحميل القائمة مجددًا. لم تتغير سجلاتك المحفوظة.",
              "Listeyi yeniden yüklemeyi deneyin. Kaydedilmiş kayıtlarınız değiştirilmedi.",
            )
      : kind === "page"
        ? t(
            "Records may have changed. Return to the first page with your current filters.",
            "ربما تغيرت السجلات. عُد إلى الصفحة الأولى مع الاحتفاظ بعوامل التصفية الحالية.",
            "Kayıtlar değişmiş olabilir. Geçerli filtrelerle ilk sayfaya dönün.",
          )
        : kind === "filtered"
          ? t(
              "Try another search or clear the filters to see all records.",
              "جرّب بحثًا آخر أو امسح عوامل التصفية لعرض جميع السجلات.",
              "Başka bir arama deneyin veya tüm kayıtları görmek için filtreleri temizleyin.",
            )
          : resource === "articles"
            ? t(
                "Create your first draft using the button above. It stays private until you publish it.",
                "أنشئ مسودتك الأولى بالزر أعلاه. تبقى خاصة حتى تنشرها.",
                "Yukarıdaki düğmeyle ilk taslağınızı oluşturun. Siz yayımlayana kadar gizli kalır.",
              )
            : resource === "discounts"
              ? t(
                  "Create a draft discount using the form above. It will not apply until activated.",
                  "أنشئ مسودة خصم باستخدام النموذج أعلاه. لن يُطبق حتى يتم تفعيله.",
                  "Yukarıdaki formla taslak indirim oluşturun. Etkinleştirilene kadar uygulanmaz.",
                )
              : resource === "products"
                ? t(
                    "Add your first product or import a product file using the controls above.",
                    "أضف أول منتج أو استورد ملف منتجات باستخدام الأزرار أعلاه.",
                    "Yukarıdaki kontrollerle ilk ürününüzü ekleyin veya bir ürün dosyasını içe aktarın.",
                  )
                : t(
                    "Customers will appear here after they create an account or place an order.",
                    "سيظهر العملاء هنا بعد إنشاء حساب أو تقديم طلب.",
                    "Müşteriler hesap oluşturduktan veya sipariş verdikten sonra burada görünür.",
                  );
  return (
    <div
      className="m-list-feedback"
      data-list-state={kind}
      role={kind === "error" ? "alert" : "status"}
    >
      <h2>{title}</h2>
      <p>{detail}</p>
      {kind !== "empty" && (
        <a href={href} className="m-button m-outline">
          {kind === "error"
            ? t("Try again", "إعادة المحاولة", "Yeniden dene")
            : kind === "page"
              ? t("First page", "الصفحة الأولى", "İlk sayfa")
              : t("Clear filters", "مسح التصفية", "Filtreleri temizle")}
        </a>
      )}
    </div>
  );
}
export function MerchantListRange({
  locale,
  offset,
  count,
  size,
}: {
  locale: Locale;
  offset: number;
  count: number;
  size: number;
}) {
  if (
    !size ||
    ![offset, count, size].every(Number.isSafeInteger) ||
    offset < 0 ||
    size < 0 ||
    offset + size > count
  )
    return null;
  const f = new Intl.NumberFormat(locale),
    from = f.format(offset + 1),
    to = f.format(offset + size),
    total = f.format(count);
  return (
    <p className="m-help" data-list-range>
      {locale === "ar"
        ? `عرض ${from}–${to} من ${total}`
        : locale === "tr"
          ? `${total} kayıttan ${from}–${to} arası gösteriliyor`
          : `Showing ${from}–${to} of ${total}`}
    </p>
  );
}
