import { Worker } from "node:worker_threads";
import { join } from "node:path";
import { reportRange, type ReportPreset } from "@bubbles/reporting";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import ExcelJS from "exceljs";
import { csvDownload } from "./bulk-import/spreadsheet";

export const REPORT_LIMIT = 5000;
export const BACKGROUND_REPORT_LIMIT = 20000;
export const REPORT_MAX_BYTES = 8 * 1024 * 1024;
export const REPORT_VERSION = "order-accounting-v1";
export const METRICS = [
  "original_order_total",
  "current_order_total",
  "paid_total",
  "refunded_total",
] as const;
export type ReportQuery = {
  dataset?: "accounting" | "movements";
  from?: string;
  to?: string;
  timezone?: string;
  preset?: ReportPreset;
  format: "csv" | "xlsx";
};
export function reportQuery(raw: Record<string, unknown>): ReportQuery {
  if (raw.format !== "csv" && raw.format !== "xlsx")
    throw Error("Invalid format");
  reportRange(raw);
  return { ...raw, format: raw.format } as ReportQuery;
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
export async function readAccountingSnapshot(
  scope: MedusaContainer,
  query: ReportQuery,
  background = false,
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
    const range = reportRange(query, cutoff.toISOString());
    if (range.start && range.end)
      q.where("o.created_at", ">=", range.start).where(
        "o.created_at",
        "<",
        range.end,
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
      .limit(
        (background ? BACKGROUND_REPORT_LIMIT : REPORT_LIMIT) + 1,
      )) as Row[];
    if (rows.length > (background ? BACKGROUND_REPORT_LIMIT : REPORT_LIMIT))
      throw Error("Report too large: narrow the date range");
    if (new Set(rows.map((r) => r.id)).size !== rows.length)
      throw Error("Ambiguous accounting summaries");
    return { cutoff, range, ...accountingRows(rows), count: rows.length };
  });
  return result;
}
export async function generateAccountingReport(
  scope: MedusaContainer,
  query: ReportQuery,
  background = false,
) {
  const result = await readAccountingSnapshot(scope, query, background);
  const content = background
    ? await isolatedReportRender(result, query.format)
    : await renderAccountingReport(result, query.format);
  return { content, cutoff: result.cutoff, count: result.count };
}
export async function orderAccountingReport(
  scope: MedusaContainer,
  query: ReportQuery,
) {
  return (await generateAccountingReport(scope, query)).content;
}
export async function renderAccountingReport(
  result: {
    cutoff: Date;
    range: ReturnType<typeof reportRange>;
    detail: string[][];
    summary: string[][];
    count: number;
  },
  format: "csv" | "xlsx",
) {
  const metadata = [
    ["schema", REPORT_VERSION],
    ["generated_at_utc", result.cutoff.toISOString()],
    ["range_version", "merchant-calendar-v1"],
    ["timezone", result.range.timezone],
    ["preset", result.range.preset],
    ["from_inclusive_local", result.range.from || "all retained history"],
    ["through_inclusive_local", result.range.to || "snapshot cutoff"],
    ["start_inclusive_utc", result.range.start || "all retained history"],
    ["end_exclusive_utc", result.range.end || "snapshot cutoff"],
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
  if (format === "csv")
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

export function isolatedReportRender(
  result: unknown,
  format: "csv" | "xlsx",
  kind: "accounting" | "movements" = "accounting",
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(join(__dirname, "report-render-worker.js"), {
      workerData: { result, format, kind },
      env: {},
      resourceLimits: {
        maxOldGenerationSizeMb: 256,
        maxYoungGenerationSizeMb: 32,
      },
    });
    const timer = setTimeout(() => {
      void worker.terminate();
      reject(Error("Report rendering deadline"));
    }, 45000);
    worker.once("message", (value) => {
      clearTimeout(timer);
      void worker.terminate();
      if (!(value instanceof Uint8Array) || value.byteLength > REPORT_MAX_BYTES)
        reject(Error("Report rendering unavailable"));
      else resolve(Buffer.from(value));
    });
    worker.once("error", () => {
      clearTimeout(timer);
      reject(Error("Report rendering unavailable"));
    });
    worker.once("exit", () => {
      clearTimeout(timer);
      reject(Error("Report rendering stopped"));
    });
  });
}
