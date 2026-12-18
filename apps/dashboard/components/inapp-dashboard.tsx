import { MerchantShell } from "./merchant-shell";
import { admin, requireMerchant, type AdminProduct } from "../lib/medusa-admin";
export async function InAppDashboard({ locale }: { locale: "ar" | "en" }) {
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
          <h1>{ar ? "نظرة عامة" : "Overview"}</h1>
          <p>
            {ar
              ? "إدارة المنتجات والأسعار والصور والمخزون والعروض."
              : "Manage products, pricing, images, stock and offers."}
          </p>
        </div>
      </div>
      <div className="m-overview-grid">
        <section className="m-panel">
          <h2>{ar ? "المنتجات" : "Products"}</h2>
          <strong className="m-overview-count">{count(products)}</strong>
          <p>
            {ar
              ? "عدّل أسماء الروائح ووصفها، وأسعار الخيارات وصورها ومخزونها، وتحكّم بالنشر."
              : "Edit scent names and descriptions, variant prices, product images and stock, and control publication."}
          </p>
          {products.status === "rejected" && (
            <p role="alert">
              {ar
                ? "تعذّر تحميل عدد المنتجات."
                : "Product count could not be loaded."}
            </p>
          )}
          <div className="m-media-buttons">
            <a className="m-button" href={`/${locale}/products`}>
              {ar ? "إدارة المنتجات" : "Manage products"}
            </a>
            <a className="m-button m-outline" href={`/${locale}/products/new`}>
              {ar ? "إضافة منتج" : "Add product"}
            </a>
          </div>
        </section>
        <section className="m-panel">
          <h2>{ar ? "الخصومات والعروض" : "Discounts & offers"}</h2>
          <strong className="m-overview-count">{count(offers)}</strong>
          <p>
            {ar
              ? "أنشئ عروض نسبة مئوية برمز أو تلقائية. احفظ مسودة وراجعها قبل التفعيل."
              : "Create code-based or automatic percentage offers. Save a draft and review it before activation."}
          </p>
          {offers.status === "rejected" && (
            <p role="alert">
              {ar
                ? "تعذّر تحميل عدد العروض."
                : "Offer count could not be loaded."}
            </p>
          )}
          <a className="m-button" href={`/${locale}/discounts`}>
            {ar ? "إدارة العروض" : "Manage offers"}
          </a>
        </section>
      </div>
      <section className="m-panel" id="recent-products">
        <h2>
          {ar ? "المنتجات — آخر التحديثات" : "Products — recently updated"}
        </h2>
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
                      ? ar
                        ? "منشور"
                        : "Published"
                      : p.status === "draft"
                        ? ar
                          ? "مسودة"
                          : "Draft"
                        : p.status}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>{ar ? "لا توجد منتجات بعد." : "No products yet."}</p>
          )
        ) : (
          <p role="alert">
            {ar ? "تعذّر تحميل المنتجات." : "Products could not be loaded."}
          </p>
        )}
        <a className="m-text-link" href={`/${locale}/products`}>
          {ar ? "عرض جميع المنتجات" : "View all products"}
        </a>
      </section>
      <section className="m-panel">
        <h2>{ar ? "تحديث منتج" : "Updating a product"}</h2>
        <p>
          {ar
            ? "افتح المنتج من القائمة لتعديل معلوماته وصوره وأسعاره ومخزونه حسب الموقع. لإضافة خيار أو إزالته، ألغِ نشر المنتج أولًا. تغييرات الصور والأسعار والمخزون قد تظهر مباشرة في المتجر."
            : "Open a product from the list to edit its information, images, prices and stock by location. Unpublish before adding or removing variants. Image, price and stock changes can affect the live store immediately."}
        </p>
      </section>
      <section className="m-panel">
        <h2>{ar ? "عمليات غير متاحة بعد" : "Operations not yet available"}</h2>
        <p>
          {ar
            ? "توجد مسارات محددة للطلبات والمدفوعات وأمان الحساب، لكنها ليست قبولًا للإنتاج. دليل العملاء للقراءة فقط؛ لم تكتمل عمليات تعديل الحسابات والإرجاع والفواتير الضريبية والتقارير الشاملة. لا تُعرض أرقام وهمية."
            : "Scoped order, payment and account-security paths exist but are not production accepted. Customer lookup is read-only; account editing, returns, legal invoices and full analytics remain unfinished. No placeholder revenue or order totals are presented."}
        </p>
      </section>
    </MerchantShell>
  );
}
