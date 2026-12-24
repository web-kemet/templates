import ExcelJS from "exceljs";
import { checkoutFiatMinorUnits } from "../checkout-persistence/fiat-amount";
import { inflateRawSync } from "node:zlib";
import {
  LEGACY_COLUMNS,
  IMPORT_COLUMNS,
  TURKISH_HEADERS,
  normalizeTable,
  csvDelimiter,
} from "./turkish";
export const COLUMNS = LEGACY_COLUMNS;
export const MAX_FILE_BYTES = 256 * 1024,
  MAX_ROWS = 200,
  MAX_PRODUCTS = 50;
export function invalid(): never {
  throw Error(
    "Invalid spreadsheet: use the version-1 template, maximum 200 variant rows / 50 products / 256 KiB; plain values only.",
  );
}
// CRC is integrity checking, not authentication. Normalize to stored ZIP records so
// a streaming XLSX parser cannot consume unscanned local entries/descriptors.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(data: Buffer) {
  let c = 0xffffffff;
  for (const v of data) c = crcTable[(c ^ v) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function canonicalZip(entries: { name: string; data: Buffer }[]) {
  const locals: Buffer[] = [],
    central: Buffer[] = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const n = Buffer.from(name),
      crc = crc32(data),
      local = Buffer.alloc(30),
      c = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(data.length, 20);
    c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(offset, 42);
    locals.push(local, n, data);
    central.push(c, n);
    offset += local.length + n.length + data.length;
  }
  const directory = Buffer.concat(central),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}
/** Validate before the XLSX library sees any ZIP data. No archives other than bounded OOXML. */
export function checkXlsxZip(b: Buffer) {
  if (
    b.length > MAX_FILE_BYTES ||
    b.length < 22 ||
    b.readUInt32LE(0) !== 0x04034b50
  )
    invalid();
  let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--)
    if (b.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  if (
    end < 0 ||
    end + 22 + b.readUInt16LE(end + 20) !== b.length ||
    b.readUInt16LE(end + 4) !== 0 ||
    b.readUInt16LE(end + 6) !== 0
  )
    invalid();
  const count = b.readUInt16LE(end + 10),
    size = b.readUInt32LE(end + 12),
    start = b.readUInt32LE(end + 16);
  if (
    !count ||
    count > 100 ||
    count !== b.readUInt16LE(end + 8) ||
    start + size !== end
  )
    invalid();
  let pos = start,
    total = 0;
  const names = new Set<string>();
  const entries: { name: string; data: Buffer }[] = [];
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || b.readUInt32LE(pos) !== 0x02014b50) invalid();
    const flags = b.readUInt16LE(pos + 8),
      method = b.readUInt16LE(pos + 10),
      compressed = b.readUInt32LE(pos + 20),
      expanded = b.readUInt32LE(pos + 24),
      len = b.readUInt16LE(pos + 28),
      extra = b.readUInt16LE(pos + 30),
      comment = b.readUInt16LE(pos + 32),
      offset = b.readUInt32LE(pos + 42);
    if (
      pos + 46 + len + extra + comment > end ||
      flags & 1 ||
      ![0, 8].includes(method) ||
      expanded > 2 * 1024 * 1024 ||
      (total += expanded) > 4 * 1024 * 1024 ||
      offset + 30 > start
    )
      invalid();
    const name = b.subarray(pos + 46, pos + 46 + len).toString("utf8");
    if (
      names.has(name) ||
      !/^[A-Za-z0-9_./\[\]-]+$/.test(name) ||
      name.includes("..") ||
      name.startsWith("/") ||
      /(?:vba|embeddings|externalLinks|activeX|customUI|macrosheets|xl\/(?:media|drawings|charts)\/)/i.test(
        name,
      )
    )
      invalid();
    names.add(name);
    if (
      b.readUInt32LE(offset) !== 0x04034b50 ||
      b.readUInt16LE(offset + 8) !== method ||
      b.readUInt16LE(offset + 6) !== flags
    )
      invalid();
    const localLen = b.readUInt16LE(offset + 26),
      localExtra = b.readUInt16LE(offset + 28),
      dataStart = offset + 30 + localLen + localExtra;
    if (
      b.subarray(offset + 30, offset + 30 + localLen).toString("utf8") !==
        name ||
      dataStart + compressed > start
    )
      invalid();
    const data = b.subarray(dataStart, dataStart + compressed);
    const xml =
      method === 8
        ? inflateRawSync(data, { maxOutputLength: Math.max(1, expanded) })
        : data;
    if (xml.length !== expanded || crc32(xml) !== b.readUInt32LE(pos + 16))
      invalid();
    if (
      /\.(?:xml|rels)$/.test(name) &&
      /<!DOCTYPE|<!ENTITY|TargetMode\s*=\s*["']External|<\s*(?:\w+:)?f[\s>]|<\s*(?:\w+:)?hyperlink[\s>]/i.test(
        xml.toString("utf8"),
      )
    )
      invalid();
    entries.push({ name, data: xml });
    pos += 46 + len + extra + comment;
  }
  if (
    pos !== end ||
    !names.has("[Content_Types].xml") ||
    !names.has("xl/workbook.xml")
  )
    invalid();
  return canonicalZip(entries);
}
export function parseCsv(text: string, delimiter: "," | ";" = ","): string[][] {
  if (Buffer.byteLength(text) > MAX_FILE_BYTES || text.includes("\0"))
    invalid();
  text = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  const push = () => {
    row.push(cell);
    cell = "";
    closed = false;
    if (row.length > IMPORT_COLUMNS.length) invalid();
  };
  const line = () => {
    push();
    rows.push(row);
    row = [];
    if (rows.length > MAX_ROWS + 1) invalid();
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else cell += c;
    } else if (c === '"') {
      if (cell || closed) invalid();
      quoted = true;
    } else if (c === delimiter) push();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      line();
    } else {
      if (closed) invalid();
      cell += c;
    }
    if (cell.length > 5000) invalid();
  }
  if (quoted) invalid();
  if (cell || row.length || closed) line();
  return rows;
}
export async function parseSpreadsheet(b: Buffer, format: "csv" | "xlsx") {
  let rows: string[][];
  const numericCells = new Set<string>();
  if (format === "csv") {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(b);
    rows = parseCsv(text, csvDelimiter(text));
  } else {
    const canonical = checkXlsxZip(b);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(canonical as never);
    if (workbook.worksheets.length !== 1) invalid();
    const sheet = workbook.worksheets[0];
    if (
      sheet.rowCount > MAX_ROWS + 1 ||
      sheet.columnCount > IMPORT_COLUMNS.length
    )
      invalid();
    rows = [];
    let decodedBytes = 0;
    for (let r = 1; r <= sheet.rowCount; r++) {
      const row: string[] = [];
      for (let c = 1; c <= sheet.columnCount; c++) {
        const v = sheet.getRow(r).getCell(c).value;
        if (v !== null && typeof v !== "string" && typeof v !== "number")
          invalid();
        if (typeof v === "number") numericCells.add(`${r - 1}:${c - 1}`);
        const text = v === null ? "" : String(v);
        decodedBytes += Buffer.byteLength(text, "utf8");
        if (text.length > 5000 || decodedBytes > 512 * 1024) invalid();
        row.push(text);
      }
      rows.push(row);
    }
  }
  return normalizeTable(rows, numericCells);
}
export function safeCell(s: unknown) {
  const text = String(s ?? "");
  return /^[\s\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u206f]*[=+\-@]/.test(
    text,
  )
    ? "'" + text
    : text;
}
export function csvDownload(rows: unknown[][]) {
  return (
    "\uFEFF" +
    rows
      .map((r) =>
        r.map((v) => '"' + safeCell(v).replace(/"/g, '""') + '"').join(","),
      )
      .join("\r\n") +
    "\r\n"
  );
}
export async function template(
  format: "csv" | "xlsx",
  language: "en-ar" | "tr" = "en-ar",
  currency = language === "tr" ? "try" : "usd",
) {
  // An example must validate for the selected currency, including zero-decimal currencies.
  if (
    !/^[a-z]{3}$/.test(currency) ||
    checkoutFiatMinorUnits("7", currency) === null
  )
    throw Error("Unsupported template currency");
  const price =
    checkoutFiatMinorUnits("7.50", currency) === null ? "7" : "7.50";
  const sample = [
    "example-soap",
    "Example soap",
    "صابون تجريبي",
    "Merchant supplied description",
    "وصف يقدمه التاجر",
    "Size",
    "100 g",
    "EXAMPLE-100",
    currency,
    price,
    "0",
    "",
    "",
  ];
  const headers = language === "tr" ? TURKISH_HEADERS : [...COLUMNS];
  const values =
    language === "tr"
      ? [
          "Örnek Sabun",
          "Tüccarın sağladığı açıklama",
          "SABUN-ÇİLEK-100",
          currency.toUpperCase(),
          price.replace(".", ","),
          "0",
        ]
      : sample;
  if (format === "csv")
    return Buffer.from(csvDownload([headers, values]), "utf8");
  const w = new ExcelJS.Workbook();
  const s = w.addWorksheet(language === "tr" ? "Ürünler" : "Products_v1");
  s.addRow(headers);
  s.addRow(values);
  s.getRow(1).font = { bold: true };
  s.views = [{ state: "frozen", ySplit: 1 }];
  s.columns.forEach((c) => {
    c.width = 24;
    c.numFmt = "@";
  });
  return Buffer.from(await w.xlsx.writeBuffer());
}
