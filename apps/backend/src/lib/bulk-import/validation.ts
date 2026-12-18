import { COLUMNS, MAX_ROWS, MAX_PRODUCTS } from "./spreadsheet";
import { IMPORT_COLUMNS, skuKey } from "./turkish";
import { checkoutFiatMinorUnits } from "../checkout-persistence/fiat-amount";
export type ImportRow = Record<(typeof IMPORT_COLUMNS)[number], string> & {
  line: number;
  errors: string[];
};
export type ImportProduct = {
  handle: string;
  lines: number[];
  rows: ImportRow[];
};
export function validateRows(input: string[][]): {
  rows: ImportRow[];
  products: ImportProduct[];
} {
  if (!input.length || input.length > MAX_ROWS)
    throw Error("Between 1 and 200 rows required");
  const rows: ImportRow[] = input.map((cells, i) => {
    if (
      cells.length !== COLUMNS.length &&
      cells.length !== IMPORT_COLUMNS.length
    )
      throw Error("Invalid columns");
    const r = {
      ...Object.fromEntries(
        IMPORT_COLUMNS.map((k, c) => [
          k,
          (cells[c] || "").trim().normalize("NFC"),
        ]),
      ),
      line: i + 2,
      errors: [],
    } as unknown as ImportRow;
    const error = (s: string) => r.errors.push(s);
    if (
      Object.values(r).some(
        (v) =>
          typeof v === "string" &&
          (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v) ||
            /^[\s]*[=+\-@]/.test(v)),
      )
    )
      error("unsafe_text");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.handle) || r.handle.length > 100)
      error("invalid_handle");
    if (
      (!r.title_tr && (!r.title_en || !r.title_ar)) ||
      r.title_tr.length > 200 ||
      r.title_en.length > 200 ||
      r.title_ar.length > 200
    )
      error("titles_required_max_200");
    if (
      r.description_en.length > 4000 ||
      r.description_ar.length > 4000 ||
      r.description_tr.length > 4000
    )
      error("description_max_4000");
    if (
      !r.option_name ||
      !r.option_value ||
      r.option_name.length > 80 ||
      r.option_value.length > 100
    )
      error("option_required_max_80_100");
    if (
      !/^[A-Za-z0-9ÇĞİÖŞÜçğıöşü][A-Za-z0-9ÇĞİÖŞÜçğıöşü_-]{0,99}$/u.test(r.sku)
    )
      error("invalid_sku");
    if (
      Number(r.price) > 1000000 ||
      !/^[a-z]{3}$/.test(r.currency_code) ||
      checkoutFiatMinorUnits(r.price, r.currency_code) === null ||
      !/^\d{1,9}(?:\.\d{1,3})?$/.test(r.price)
    )
      error("invalid_price_currency");
    if (!/^(?:0|[1-9]\d{0,5}|1000000)$/.test(r.stock_quantity))
      error("invalid_stock_0_to_1000000");
    if (r.collection_id && !/^pcol_[A-Za-z0-9]{1,95}$/.test(r.collection_id))
      error("invalid_collection_id");
    if (
      r.category_ids &&
      (r.category_ids.split("|").length > 10 ||
        r.category_ids
          .split("|")
          .some((v) => !/^pcat_[A-Za-z0-9]{1,95}$/.test(v)) ||
        new Set(r.category_ids.split("|")).size !==
          r.category_ids.split("|").length)
    )
      error("invalid_category_ids");
    return r;
  });
  const products: ImportProduct[] = [];
  const skus = new Map<string, ImportRow>();
  for (const r of rows) {
    const prior = skus.get(skuKey(r.sku));
    if (prior) {
      prior.errors.push("duplicate_sku");
      r.errors.push("duplicate_sku");
    } else skus.set(skuKey(r.sku), r);
    let p = products.find((p) => p.handle === r.handle);
    if (!p) {
      p = { handle: r.handle, lines: [], rows: [] };
      products.push(p);
    }
    p.lines.push(r.line);
    p.rows.push(r);
  }
  if (products.length > MAX_PRODUCTS) throw Error("Maximum 50 products");
  for (const p of products) {
    const first = p.rows[0],
      fields = [
        "title_tr",
        "description_tr",
        "title_en",
        "title_ar",
        "description_en",
        "description_ar",
        "option_name",
        "category_ids",
        "collection_id",
      ] as const;
    for (const r of p.rows) {
      if (fields.some((k) => r[k] !== first[k]))
        r.errors.push("inconsistent_product_fields");
      if (
        p.rows.filter((other) => other.option_value === r.option_value).length >
        1
      )
        r.errors.push("duplicate_option_value");
      if (p.rows.length > 20) r.errors.push("max_20_variants_per_product");
    }
  }
  return { rows, products };
}
