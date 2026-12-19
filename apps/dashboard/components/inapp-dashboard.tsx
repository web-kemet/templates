import { message } from "@bubbles/locale/merchant-messages";
import { MerchantShell } from "./merchant-shell";
import { admin, requireMerchant, type AdminProduct } from "../lib/medusa-admin";
export async function InAppDashboard({
  locale,
}: {
  locale: "ar" | "en" | "tr";
}) {
  await requireMerchant(locale);
  const ar = locale === "ar";
  const [products, offers] = await Promise.allSettled([
    admin<{ count: number; products: AdminProduct[] }>(
      "/products?limit=5&order=-updated_at",
    ),
    admin<{ count: number }>("/promotions?limit=1"),
  ]);
  const count = (result: PromiseSettledResult<{ count: number }>) =>
    result.status === "fulfilled"
      ? new Intl.NumberFormat(locale).format(result.value.count)
      : "—";
  return (
    <MerchantShell locale={locale} active="overview">
      <div className="m-page-heading">
        <div>
          <h1>{message(locale, "m0001")}</h1>
          <p>{message(locale, "m0002")}</p>
        </div>
      </div>
      <section className="m-panel">
        <a className="m-button" href={`/${locale}/setup`}>
          {locale === "ar"
            ? "إعداد التثبيت"
            : locale === "tr"
              ? "Kurulum ayarları"
              : "Installation setup"}
        </a>
        <p>
          {locale === "ar"
            ? "راجع إعدادات المتجر قبل التشغيل."
            : locale === "tr"
              ? "Açılıştan önce mağaza ayarlarını inceleyin."
              : "Review store configuration before opening for business."}
        </p>
      </section>
      <div className="m-overview-grid">
        <section className="m-panel">
          <h2>{message(locale, "m0003")}</h2>
          <strong className="m-overview-count">{count(products)}</strong>
          <p>{message(locale, "m0004")}</p>
          {products.status === "rejected" && (
            <p role="alert">{message(locale, "m0005")}</p>
          )}
          <div className="m-media-buttons">
            <a className="m-button" href={`/${locale}/products`}>
              {message(locale, "m0006")}
            </a>
            <a className="m-button m-outline" href={`/${locale}/products/new`}>
              {message(locale, "m0007")}
            </a>
          </div>
        </section>
        <section className="m-panel">
          <h2>{message(locale, "m0008")}</h2>
          <strong className="m-overview-count">{count(offers)}</strong>
          <p>{message(locale, "m0009")}</p>
          {offers.status === "rejected" && (
            <p role="alert">{message(locale, "m0010")}</p>
          )}
          <a className="m-button" href={`/${locale}/discounts`}>
            {message(locale, "m0011")}
          </a>
        </section>
      </div>
      <section className="m-panel" id="recent-products">
        <h2>{message(locale, "m0012")}</h2>
        {products.status === "fulfilled" ? (
          products.value.products.length ? (
            <ul className="m-recent-products">
              {products.value.products.map((p) => (
                <li key={p.id}>
                  <a href={`/${locale}/products/${p.id}`}>
                    {String(
                      (ar ? p.metadata?.title_ar : p.metadata?.title_en) ||
                        p.title,
                    )}
                  </a>
                  <span>
                    {p.status === "published"
                      ? message(locale, "m0013")
                      : p.status === "draft"
                        ? message(locale, "m0014")
                        : p.status}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>{message(locale, "m0015")}</p>
          )
        ) : (
          <p role="alert">{message(locale, "m0016")}</p>
        )}
        <a className="m-text-link" href={`/${locale}/products`}>
          {message(locale, "m0017")}
        </a>
      </section>
      <section className="m-panel">
        <h2>{message(locale, "m0018")}</h2>
        <p>{message(locale, "m0019")}</p>
      </section>
      <section className="m-panel">
        <h2>{message(locale, "m0020")}</h2>
        <p>{message(locale, "m0021")}</p>
      </section>
    </MerchantShell>
  );
}
