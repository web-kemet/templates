import type { Product, Variant } from "./commerce";
export const CATALOG_PAGE_SIZE = 12;
export type CatalogQuery = Record<string, string | undefined>;
export function titleOf(product: Product, locale: string) {
  return (
    (locale === "ar"
      ? product.metadata?.title_ar
      : product.metadata?.title_en) || product.title
  );
}
export function available(variant: Variant) {
  return (
    !!variant.calculated_price &&
    (variant.manage_inventory === false ||
      variant.allow_backorder === true ||
      (typeof variant.inventory_quantity === "number" &&
        variant.inventory_quantity > 0))
  );
}
export function preferredVariant(product: Product) {
  const priced = product.variants
    .filter((v) => v.calculated_price)
    .sort(
      (a, b) =>
        a.calculated_price!.calculated_amount -
        b.calculated_price!.calculated_amount,
    );
  return priced.find(available) || priced[0];
}
function normalize(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670ـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .toLocaleLowerCase()
    .trim();
}
export function collectionTitle(product: Product, locale: string) {
  return (
    (locale === "ar"
      ? product.collection?.metadata?.title_ar
      : product.collection?.metadata?.title_en) ||
    (locale === "en"
      ? (
          {
            everyday: "Everyday",
            botanical: "Botanical",
            citrus: "Citrus",
          } as Record<string, string>
        )[product.collection?.handle || ""]
      : undefined) ||
    product.collection?.title ||
    ""
  );
}
export function catalogView(
  products: Product[],
  query: CatalogQuery,
  locale: string,
) {
  const q = (query.q || "").trim().slice(0, 100);
  const sort = ["name", "price-asc", "price-desc"].includes(query.sort || "")
    ? query.sort!
    : "name";
  const collection = query.collection || "";
  const stock = query.stock === "available";
  const matches = products.filter(
    (p) =>
      (!collection || p.collection?.handle === collection) &&
      (!stock || p.variants.some(available)) &&
      (!q ||
        normalize(
          [
            p.title,
            p.metadata?.title_en,
            p.metadata?.title_ar,
            p.description,
            p.metadata?.description_en,
            ...p.variants.map((v) => v.sku || ""),
          ].join(" "),
        ).includes(normalize(q))),
  );
  matches.sort((a, b) => {
    if (sort === "name")
      return titleOf(a, locale).localeCompare(titleOf(b, locale), locale);
    const price = (p: Product) =>
      Math.min(
        ...p.variants
          .filter((v) => v.calculated_price)
          .map((v) => v.calculated_price!.calculated_amount),
      );
    const av = price(a),
      bv = price(b);
    if (!Number.isFinite(av)) return Number.isFinite(bv) ? 1 : 0;
    if (!Number.isFinite(bv)) return -1;
    return (
      (sort === "price-asc" ? av - bv : bv - av) ||
      titleOf(a, locale).localeCompare(titleOf(b, locale), locale)
    );
  });
  const pages = Math.max(1, Math.ceil(matches.length / CATALOG_PAGE_SIZE));
  const requested = Number(query.p);
  const page = Math.min(
    pages,
    Math.max(1, Number.isSafeInteger(requested) ? requested : 1),
  );
  return {
    q,
    sort,
    collection,
    stock,
    page,
    pages,
    total: matches.length,
    products: matches.slice(
      (page - 1) * CATALOG_PAGE_SIZE,
      page * CATALOG_PAGE_SIZE,
    ),
  };
}
