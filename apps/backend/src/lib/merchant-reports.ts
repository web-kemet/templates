import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import ExcelJS from "exceljs";
import { csvDownload } from "./bulk-import/spreadsheet";

export const REPORT_LIMIT = 5000;
export const REPORT_VERSION = "order-accounting-v1";
export const METRICS = [
  "original_order_total",
  "current_order_total",
  "paid_total",
  "refunded_total",
] as const;
export type ReportQuery = {
  from?: string;
  to?: string;
  format: "csv" | "xlsx";
};
export function reportQuery(raw: Record<string, unknown>): ReportQuery {
  if (Object.keys(raw).some((k) => !["from", "to", "format"].includes(k)))
    throw Error("Invalid filters");
  if (raw.format !== "csv" && raw.format !== "xlsx")
    throw Error("Invalid format");
  const date = (v: unknown) => {
    if (
      typeof v !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
      !Number.isFinite(Date.parse(v)) ||
      new Date(v).toISOString().slice(0, 10) !== v
    )
      throw Error("Invalid date");
    return v;
  };
  if ((raw.from === undefined) !== (raw.to === undefined))
    throw Error("Both dates required");
  const from = raw.from === undefined ? undefined : date(raw.from);
  const to = raw.to === undefined ? undefined : date(raw.to);
  if (from && to && from > to) throw Error("Reversed dates");
  return { from, to, format: raw.format };
}
// Exact decimal arithmetic; no JavaScript floating point or cross-currency totals.
export function decimal(value: unknown): string {
  if (typeof value !== "string" || !/^-?\d{1,30}(?:\.\d{1,20})?$/.test(value))
    throw Error("Unsupported accounting value");
  const negative = value.startsWith("-");
  const [whole, fraction = ""] = (negative ? value.slice(1) : value).split(".");
  const w = whole.replace(/^0+(?=\d)/, "");
  const f = fraction.replace(/0+$/, "");
  return `${negative && (w !== "0" || f) ? "-" : ""}${w}${f ? "." + f : ""}`;
}
export function addDecimal(a: string, b: string): string {
  const scaled = (s: string) => {
    s = decimal(s);
    const neg = s.startsWith("-");
    if (neg) s = s.slice(1);
    const [w, f = ""] = s.split(".");
    return BigInt(w + f.padEnd(20, "0")) * (neg ? -1n : 1n);
  };
  const sum = scaled(a) + scaled(b),
    abs = (sum < 0n ? -sum : sum).toString().padStart(21, "0");
  return decimal(
    `${sum < 0n ? "-" : ""}${abs.slice(0, -20)}.${abs.slice(-20)}`,
  );
}
type Row = {
  id: string;
  display_id: string | number;
  created_at: Date | string;
  status: string;
  currency_code: string;
  summary_id: string | null;
} & Record<(typeof METRICS)[number], string | null>;
export function accountingRows(rows: Row[]) {
  const summary = new Map<string, { count: number; totals: string[] }>();
  const detail = rows.map((row) => {
    if (!row.summary_id || !/^[a-z]{3}$/.test(row.currency_code))
      throw Error("Incomplete native accounting");
    const amounts = METRICS.map((key) => decimal(row[key]));
    const current = summary.get(row.currency_code) || {
      count: 0,
      totals: METRICS.map(() => "0"),
    };
    current.count++;
    current.totals = current.totals.map((v, i) => addDecimal(v, amounts[i]));
    summary.set(row.currency_code, current);
    return [
      row.id,
      String(row.display_id),
      new Date(row.created_at).toISOString(),
      row.status,
      row.currency_code,
      ...amounts,
    ];
  });
  return {
    detail,
    summary: [...summary]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, v]) => [currency, String(v.count), ...v.totals]),
  };
}
/** Read-only repeatable snapshot. No customer contact/address fields, provider requests or order writes. */
export async function orderAccountingReport(
  scope: MedusaContainer,
  query: ReportQuery,
) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const result = await db.transaction(async (trx) => {
    await trx.raw("set transaction isolation level repeatable read, read only");
    await trx.raw("set local statement_timeout = '8000ms'");
    const cutoff = (await trx.raw("select transaction_timestamp() as cutoff"))
      .rows[0].cutoff as Date;
    const q = trx("order as o")
      .leftJoin("order_summary as s", function () {
        this.on("s.order_id", "=", "o.id")
          .andOn("s.version", "=", "o.version")
          .andOnNull("s.deleted_at");
      })
      .whereNull("o.deleted_at")
      .where("o.is_draft_order", false)
      .where("o.created_at", "<", cutoff);
    if (query.from && query.to)
      q.where("o.created_at", ">=", query.from + "T00:00:00.000Z").where(
        "o.created_at",
        "<",
        new Date(Date.parse(query.to) + 86400000).toISOString(),
      );
    const rows = (await q
      .select(
        "o.id",
        "o.display_id",
        "o.created_at",
        "o.status",
        "o.currency_code",
        "s.id as summary_id",
        ...METRICS.map((key) =>
          trx.raw(`coalesce(s.totals->?->>'value',s.totals->>?) as ??`, [
            "raw_" + key,
            key,
            key,
          ]),
        ),
      )
      .orderBy("o.created_at")
      .orderBy("o.id")
      .limit(REPORT_LIMIT + 1)) as Row[];
    if (rows.length > REPORT_LIMIT)
      throw Error("Report too large: narrow the date range");
    if (new Set(rows.map((r) => r.id)).size !== rows.length)
      throw Error("Ambiguous accounting summaries");
    return { cutoff, ...accountingRows(rows), count: rows.length };
  });
  const metadata = [
    ["schema", REPORT_VERSION],
    ["generated_at_utc", result.cutoff.toISOString()],
    ["timezone", "UTC"],
    ["from_inclusive_utc", query.from || "all retained history"],
    ["through_inclusive_utc", query.to || "snapshot cutoff"],
    [
      "recognition",
      "Orders created in range; current accounting as of snapshot, NOT cash movement in range",
    ],
    [
      "exclusions",
      "Draft orders and soft-deleted orders excluded; all other statuses included, including canceled",
    ],
    [
      "money",
      "Major currency units; decimal text preserves precision; no currency conversion",
    ],
    [
      "limitations",
      "Not gross/net sales, profit, tax report or legal invoice. Deleted/missing history is not reconstructed.",
    ],
    ["rows", String(result.count)],
  ];
  const detailHeader = [
    "order_id",
    "display_id",
    "created_at_utc",
    "status",
    "currency",
    ...METRICS,
  ];
  const summaryHeader = ["currency", "order_count", ...METRICS];
  if (query.format === "csv")
    return Buffer.from(
      csvDownload([
        ...metadata,
        [],
        ["currency_summary"],
        summaryHeader,
        ...result.summary,
        [],
        ["order_details"],
        detailHeader,
        ...result.detail,
      ]),
      "utf8",
    );
  const book = new ExcelJS.Workbook();
  for (const [name, rows] of [
    ["Metadata", metadata],
    ["Currency summary", [summaryHeader, ...result.summary]],
    ["Orders", [detailHeader, ...result.detail]],
  ] as const) {
    const sheet = book.addWorksheet(name);
    for (const row of rows) sheet.addRow(row.map(String));
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    sheet.columns.forEach((c) => {
      c.width = 26;
      c.numFmt = "@";
    });
  }
  return Buffer.from(await book.xlsx.writeBuffer());
}
