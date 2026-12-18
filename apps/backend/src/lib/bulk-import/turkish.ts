import { createHash } from "node:crypto";
export const LEGACY_COLUMNS = [
  "handle",
  "title_en",
  "title_ar",
  "description_en",
  "description_ar",
  "option_name",
  "option_value",
  "sku",
  "currency_code",
  "price",
  "stock_quantity",
  "category_ids",
  "collection_id",
] as const;
export const IMPORT_COLUMNS = [
  ...LEGACY_COLUMNS,
  "title_tr",
  "description_tr",
] as const;
type Column = (typeof IMPORT_COLUMNS)[number];
export const TURKISH_HEADERS = [
  "Ürün Adı",
  "Açıklama",
  "Stok Kodu",
  "Para Birimi",
  "Fiyat",
  "Stok Miktarı",
];
const fold = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/ı/g, "i")
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
const labels: Partial<Record<Column, string[]>> = {
  handle: ["Ürün Bağlantısı", "Ürün Slug", "Bağlantı Kodu", "Handle"],
  title_tr: [
    "Ürün Adı",
    "Ürün İsmi",
    "Ürün Başlığı",
    "Türkçe Ürün Adı",
    "Türkçe Ad",
    "Adı",
  ],
  description_tr: ["Açıklama", "Ürün Açıklaması", "Türkçe Açıklama"],
  title_en: ["İngilizce Ürün Adı", "İngilizce Ad"],
  title_ar: ["Arapça Ürün Adı", "Arapça Ad"],
  description_en: ["İngilizce Açıklama"],
  description_ar: ["Arapça Açıklama"],
  option_name: ["Seçenek Adı", "Seçenek"],
  option_value: [
    "Seçenek Değeri",
    "Varyant",
    "Varyant Değeri",
    "Varyant Adı",
    "Beden",
  ],
  sku: ["Stok Kodu", "Ürün Kodu", "Ürün SKU", "SKU"],
  currency_code: ["Para Birimi", "Döviz", "Döviz Kodu"],
  price: ["Fiyat", "Birim Fiyat", "Satış Fiyatı"],
  stock_quantity: ["Stok", "Stok Miktarı", "Stok Adedi", "Adet", "Miktar"],
  category_ids: ["Kategori Kimlikleri", "Kategori ID", "Kategori IDleri"],
  collection_id: ["Koleksiyon Kimliği", "Koleksiyon ID"],
};
const aliases = new Map<string, Column>();
const turkishKeys = new Set<string>();
for (const key of IMPORT_COLUMNS) aliases.set(fold(key), key);
for (const [key, values] of Object.entries(labels))
  for (const value of values!) {
    const f = fold(value);
    const existing = aliases.get(f);
    if (existing && existing !== key) throw Error("Ambiguous header alias");
    aliases.set(f, key as Column);
    if (!IMPORT_COLUMNS.some((k) => fold(k) === f)) turkishKeys.add(f);
  }
export function skuKey(value: string) {
  return value.normalize("NFC").replace(/[İı]/g, "i").toLowerCase();
}
/** Deterministic technical identity, never infer product grouping or translate supplier titles. */
export function generatedHandle(sku: string) {
  return (
    "import-" +
    createHash("sha256").update(skuKey(sku)).digest("hex").slice(0, 24)
  );
}
function turkishPrice(value: string, numeric: boolean) {
  if (numeric || !value) return value;
  if (value.includes(",")) {
    if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,3}$/.test(value))
      throw Error("Invalid Turkish decimal");
    return value.replace(/\./g, "").replace(",", ".");
  }
  // A text value such as 1.234 is ambiguous (thousands vs three decimal places).
  if (/^\d+\.\d{3}$/.test(value))
    throw Error("Ambiguous Turkish price; use 1234 or 1234,00");
  return value;
}
export function normalizeTable(
  table: string[][],
  numericCells: Set<string> = new Set(),
): string[][] {
  if (
    table.length < 2 ||
    !table[0].length ||
    table[0].length > IMPORT_COLUMNS.length
  )
    throw Error("Missing headers");
  const headers = table[0].map((h) => {
    if (h.length > 100) throw Error("Header too long");
    const key = aliases.get(fold(h));
    if (!key) throw Error("Unknown header");
    return key;
  });
  if (new Set(headers).size !== headers.length)
    throw Error("Duplicate or ambiguous header");
  const tr =
    table[0].some((h) => turkishKeys.has(fold(h))) ||
    headers.includes("title_tr");
  const required: Column[] = [
    "sku",
    "currency_code",
    "price",
    "stock_quantity",
  ];
  if (
    !required.every((c) => headers.includes(c)) ||
    !(
      headers.includes("title_tr") ||
      (headers.includes("title_en") && headers.includes("title_ar"))
    )
  )
    throw Error("Required columns missing");
  if (
    !tr &&
    (!headers.includes("handle") ||
      !headers.includes("option_name") ||
      !headers.includes("option_value"))
  )
    throw Error("Legacy template columns required");
  const extended = tr || headers.includes("description_tr");
  return table.slice(1).map((cells, index) => {
    if (cells.length !== headers.length) throw Error("Uneven columns");
    const r = Object.fromEntries(IMPORT_COLUMNS.map((k) => [k, ""])) as Record<
      Column,
      string
    >;
    headers.forEach((key, c) => {
      r[key] = cells[c].trim().normalize("NFC");
    });
    if (tr) {
      const priceIndex = headers.indexOf("price");
      r.price = turkishPrice(
        r.price,
        numericCells.has(`${index + 1}:${priceIndex}`),
      );
      if (
        !numericCells.has(
          `${index + 1}:${headers.indexOf("stock_quantity")}`,
        ) &&
        /^\d{1,3}(?:\.\d{3})+$/.test(r.stock_quantity)
      )
        r.stock_quantity = r.stock_quantity.replace(/\./g, "");
      if (!r.handle && r.sku) r.handle = generatedHandle(r.sku);
      if (!r.option_name) r.option_name = "Seçenek";
      if (!r.option_value) r.option_value = "Standart";
      r.currency_code = ["TL", "₺"].includes(r.currency_code.toUpperCase())
        ? "try"
        : r.currency_code.toLowerCase();
    }
    return (extended ? IMPORT_COLUMNS : LEGACY_COLUMNS).map((k) => r[k]);
  });
}
export function csvDelimiter(text: string): "," | ";" {
  let quote = false,
    commas = 0,
    semicolons = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quote && text[i + 1] === '"') {
        i++;
        continue;
      }
      quote = !quote;
    } else if (!quote) {
      if (c === "\r" || c === "\n") break;
      if (c === ",") commas++;
      if (c === ";") semicolons++;
    }
  }
  if (commas && semicolons) throw Error("Ambiguous CSV delimiter");
  return semicolons ? ";" : ",";
}
