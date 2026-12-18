import { ProductCommerceSetup } from "./product-commerce-setup";
import { MerchantMedia } from "./merchant-media";
import { MerchantVariants } from "./merchant-variants";
import { notFound } from "next/navigation";
import { MerchantShell } from "./merchant-shell";
import { ProductForm, ProductLifecycle } from "./merchant-product-form";
import {
  admin,
  getProduct,
  requireMerchant,
  AdminError,
  type AdminProduct,
} from "../lib/medusa-admin";
type Locale = "ar" | "en";
export function ProductMessage({
  locale,
  query,
}: {
  locale: Locale;
  query: Record<string, string | undefined>;
}) {
  const ar = locale === "ar";
  return (
    <>
      {query.error && (
        <p role="alert" className="m-notice">
          {ar
            ? "تعذّر حفظ العملية. أعد تحميل الصفحة وتحقّق من الحقول والتأكيد والصلاحيات. لا يمكن تكرار توليفة خيار، أو خفض المخزون دون المحجوز، أو تغيير البنية بعد النشر."
            : "The operation could not be saved. Reload and check fields, confirmation and permissions. Duplicate option combinations, stock below reservations, stale forms and structural changes to published products are blocked."}
        </p>
      )}
      {query.saved && (
        <p role="status" className="m-notice">
          {ar ? "حُفظ التغيير في Medusa." : "Change saved in Medusa."}
        </p>
      )}
    </>
  );
}
export async function MerchantProducts({
  locale,
  query,
}: {
  locale: Locale;
  query: Record<string, string | undefined>;
}) {
  await requireMerchant(locale);
  const ar = locale === "ar";
  const q = (query.q || "").trim().slice(0, 100);
  const status = ["draft", "published", "proposed", "rejected"].includes(
    query.status || "",
  )
    ? query.status
    : "";
  const n = Number(query.p);
  const page = Number.isSafeInteger(n) && n > 0 ? Math.min(n, 10000) : 1;
  const params = new URLSearchParams({
    limit: "20",
    offset: String((page - 1) * 20),
    fields: "+metadata,*variants",
    order: "-created_at",
  });
  if (q) params.set("q", q);
  if (status) params.set("status[]", status);
  let result: { products: AdminProduct[]; count: number } | undefined;
  try {
    result = await admin(`/products?${params}`);
  } catch {}
  const url = (p: number) => {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (status) search.set("status", status);
    search.set("p", String(p));
    return `/${locale}/products?${search}`;
  };
  return (
    <MerchantShell locale={locale} active="products">
      <div className="m-page-heading">
        <div>
          <h1>{ar ? "المنتجات" : "Products"}</h1>
          <p>
            {ar
              ? "الكتالوج المباشر من Medusa، وليس صفوفًا توضيحية."
              : "The live Medusa catalog, not sample table rows."}
          </p>
        </div>
        <a href={`/${locale}/products/import`} className="m-button">
          {ar ? "رفع بالجملة" : "Bulk upload"}
        </a>
        <a href={`/${locale}/products/new`} className="m-button">
          {ar ? "إضافة منتج" : "Add product"}
        </a>
      </div>
      <ProductMessage locale={locale} query={query} />
      <section className="m-panel">
        <form className="m-filters" method="get" action={`/${locale}/products`}>
          <label>
            {ar ? "بحث في عنوان الكتالوج" : "Search catalog titles"}
            <input name="q" type="search" maxLength={100} defaultValue={q} />
          </label>
          <label>
            {ar ? "الحالة" : "Status"}
            <select name="status" defaultValue={status}>
              <option value="">{ar ? "جميع الحالات" : "All statuses"}</option>
              {["draft", "published", "proposed", "rejected"].map((s) => (
                <option key={s} value={s}>
                  {statusText(s, ar)}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="m-button">
            {ar ? "تطبيق" : "Apply"}
          </button>
          <a className="m-text-link" href={`/${locale}/products`}>
            {ar ? "إعادة ضبط" : "Reset"}
          </a>
        </form>
        <p className="m-help">
          {ar
            ? "البحث يستخدم عنوان الكتالوج الأساسي في Medusa؛ ترجمة البيانات الوصفية ليست مفهرسة هنا."
            : "Search uses the primary Medusa catalog title; metadata translations are not indexed here."}
        </p>
        {!result ? (
          <p role="alert">
            {ar
              ? "تعذّر تحميل المنتجات أو لا تملك صلاحية القراءة."
              : "Products could not be loaded, or you do not have read permission."}
          </p>
        ) : (
          <>
            <p className="m-count">
              {new Intl.NumberFormat(locale).format(result.count)}{" "}
              {ar ? "منتج" : "products"}
            </p>
            <div
              className="m-table-scroll"
              tabIndex={0}
              role="region"
              aria-label={ar ? "جدول المنتجات" : "Product table"}
            >
              <table>
                <thead>
                  <tr>
                    {(ar
                      ? ["المنتج", "الرابط", "الحالة", "الخيارات", "الإجراء"]
                      : ["Product", "Handle", "Status", "Variants", "Action"]
                    ).map((t) => (
                      <th key={t} scope="col">
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.products.map((p) => (
                    <tr key={p.id}>
                      <td>
                        {String(
                          (ar ? p.metadata?.title_ar : p.metadata?.title_en) ||
                            p.title,
                        )}
                      </td>
                      <td>
                        <bdi dir="ltr">{p.handle}</bdi>
                      </td>
                      <td>
                        {statusText(p.status, ar)}
                        {p.metadata?.bubbles_catalog_withdrawn === true && (
                          <small className="m-help">
                            {" "}
                            · {ar ? "منتج تجريبي مسحوب" : "Withdrawn demo"}
                          </small>
                        )}
                      </td>
                      <td>
                        {new Intl.NumberFormat(locale).format(
                          p.variants?.length || 0,
                        )}
                      </td>
                      <td>
                        <a
                          className="m-text-link"
                          href={`/${locale}/products/${p.id}`}
                        >
                          {ar ? "تعديل" : "Edit"}
                          <span className="sr-only"> {p.title}</span>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!result.products.length && (
              <p>
                {ar
                  ? "لا توجد منتجات تطابق البحث أو الصفحة."
                  : "No products match this search or page."}
              </p>
            )}
            <nav
              className="m-pagination"
              aria-label={ar ? "صفحات المنتجات" : "Product pages"}
            >
              {page > 1 && (
                <a href={url(page - 1)}>{ar ? "السابق" : "Previous"}</a>
              )}
              {page * 20 < result.count && (
                <a href={url(page + 1)}>{ar ? "التالي" : "Next"}</a>
              )}
            </nav>
          </>
        )}
      </section>
    </MerchantShell>
  );
}
export function statusText(status: string, ar: boolean) {
  return (
    (
      {
        draft: ar ? "مسودة" : "Draft",
        published: ar ? "منشور" : "Published",
        proposed: ar ? "مقترح" : "Proposed",
        rejected: ar ? "مرفوض" : "Rejected",
      } as Record<string, string>
    )[status] || (ar ? "حالة أخرى" : "Other")
  );
}
export async function MerchantProductDetail({
  locale,
  id,
  query,
}: {
  locale: Locale;
  id: string;
  query: Record<string, string | undefined>;
}) {
  await requireMerchant(locale);
  const ar = locale === "ar";
  let product: AdminProduct | undefined;
  try {
    product = await getProduct(id);
  } catch (error) {
    if (error instanceof AdminError && error.status === 404) notFound();
  }
  return (
    <MerchantShell locale={locale} active="products">
      <div className="m-page-heading">
        <div>
          <a className="m-text-link" href={`/${locale}/products`}>
            {ar ? "العودة للمنتجات" : "Back to products"}
          </a>
          <h1>{ar ? "تعديل المنتج" : "Edit product"}</h1>
        </div>
      </div>
      <ProductMessage locale={locale} query={query} />
      {!product ? (
        <p role="alert" className="m-notice">
          {ar
            ? "تعذّر تحميل المنتج أو لا تملك الصلاحية."
            : "Product unavailable or permission denied."}
        </p>
      ) : (
        <>
          <p>
            {ar ? "الحالة الحالية:" : "Current status:"}{" "}
            <strong data-testid="product-status">
              {statusText(product.status, ar)}
            </strong>
          </p>
          <ProductForm locale={locale} product={product} />
          <MerchantMedia product={product} locale={locale} />
          <MerchantVariants product={product} locale={locale} />
          <ProductCommerceSetup
            id={product.id}
            locale={locale}
            notice={query.setup}
          />
          <ProductLifecycle locale={locale} product={product} />
        </>
      )}
    </MerchantShell>
  );
}
