import {
  MerchantListFeedback,
  MerchantListRange,
} from "./merchant-list-feedback";
import { productDisplayTitle } from "../lib/product-display-title";
import { MerchantCatalogExport } from "./merchant-catalog-export";
import { ProductTaxonomy } from "./merchant-taxonomy";
import { message } from "@bubbles/locale/merchant-messages";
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
type Locale = "ar" | "en" | "tr";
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
          {message(locale, "m0347")}
        </p>
      )}
      {query.saved && (
        <p role="status" className="m-notice">
          {message(locale, "m0348")}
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
          <h1>{message(locale, "m0003")}</h1>
          <p>{message(locale, "m0349")}</p>
        </div>
        <a href={`/${locale}/products/import`} className="m-button">
          {message(locale, "m0350")}
        </a>
        <a href={`/${locale}/products/new`} className="m-button">
          {message(locale, "m0007")}
        </a>
      </div>
      <ProductMessage locale={locale} query={query} />
      <MerchantCatalogExport locale={locale} />
      <section className="m-panel">
        <form className="m-filters" method="get" action={`/${locale}/products`}>
          <label>
            {message(locale, "m0351")}
            <input name="q" type="search" maxLength={100} defaultValue={q} />
          </label>
          <label>
            {message(locale, "m0352")}
            <select name="status" defaultValue={status}>
              <option value="">{message(locale, "m0353")}</option>
              {["draft", "published", "proposed", "rejected"].map((s) => (
                <option key={s} value={s}>
                  {statusText(s, locale)}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="m-button">
            {message(locale, "m0354")}
          </button>
          <a className="m-text-link" href={`/${locale}/products`}>
            {message(locale, "m0355")}
          </a>
        </form>
        <p className="m-help">{message(locale, "m0356")}</p>
        {!result ? (
          <MerchantListFeedback
            locale={locale}
            kind="error"
            resource="products"
            href={url(page)}
          />
        ) : (
          <>
            <p className="m-count">
              {new Intl.NumberFormat(locale).format(result.count)}{" "}
              {message(locale, "m0358")}
            </p>
            <MerchantListRange
              locale={locale}
              offset={(page - 1) * 20}
              count={result.count}
              size={result.products.length}
            />
            {result.products.length > 0 && (
              <div
                className="m-table-scroll"
                tabIndex={0}
                role="region"
                aria-label={message(locale, "m0359")}
              >
                <table>
                  <thead>
                    <tr>
                      {(
                        [
                          "column0",
                          "column1",
                          "column2",
                          "column3",
                          "column4",
                        ] as const
                      )
                        .map((key) => message(locale, key))
                        .map((t) => (
                          <th key={t} scope="col">
                            {t}
                          </th>
                        ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.products.map((p) => (
                      <tr key={p.id}>
                        <td>{productDisplayTitle(p, locale)}</td>
                        <td>
                          <bdi dir="ltr">{p.handle}</bdi>
                        </td>
                        <td>
                          {statusText(p.status, locale)}
                          {p.metadata?.bubbles_catalog_withdrawn === true && (
                            <small className="m-help">
                              {" "}
                              · {message(locale, "m0360")}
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
                            {message(locale, "m0361")}
                            <span className="sr-only">
                              {" "}
                              {productDisplayTitle(p, locale)}
                            </span>
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!result.products.length && (
              <MerchantListFeedback
                locale={locale}
                resource="products"
                kind={page > 1 ? "page" : q || status ? "filtered" : "empty"}
                href={page > 1 ? url(1) : `/${locale}/products`}
              />
            )}
            <nav className="m-pagination" aria-label={message(locale, "m0363")}>
              {page > 1 && (
                <a href={url(page - 1)}>{message(locale, "m0154")}</a>
              )}
              {page * 20 < result.count && (
                <a href={url(page + 1)}>{message(locale, "m0155")}</a>
              )}
            </nav>
          </>
        )}
      </section>
    </MerchantShell>
  );
}
export function statusText(status: string, locale: "en" | "ar" | "tr") {
  return (
    (
      {
        draft: message(locale, "m0014"),
        published: message(locale, "m0013"),
        proposed: message(locale, "m0364"),
        rejected: message(locale, "m0365"),
      } as Record<string, string>
    )[status] || message(locale, "m0366")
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
            {message(locale, "m0235")}
          </a>
          <h1>{message(locale, "m0367")}</h1>
        </div>
      </div>
      <ProductMessage locale={locale} query={query} />
      {!product ? (
        <p role="alert" className="m-notice">
          {message(locale, "m0368")}
        </p>
      ) : (
        <>
          <p>
            {message(locale, "m0369")}{" "}
            <strong data-testid="product-status">
              {statusText(product.status, locale)}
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
          <ProductTaxonomy
            locale={locale}
            id={product.id}
            result={query.taxonomy}
          />
          <ProductLifecycle locale={locale} product={product} />
        </>
      )}
    </MerchantShell>
  );
}
