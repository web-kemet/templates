import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { reportRange } from "@bubbles/reporting";
import ExcelJS from "exceljs";
import { csvDownload } from "./bulk-import/spreadsheet";
import {
  decimal,
  addDecimal,
  isolatedReportRender,
  REPORT_LIMIT,
  BACKGROUND_REPORT_LIMIT,
  type ReportQuery,
} from "./merchant-reports";
export const MOVEMENT_VERSION = "payment-movements-v1";
export type MovementRow = {
  kind: string;
  id: string;
  event_at: Date | string;
  order_id: string;
  display_id: string | number;
  currency: string;
  order_currency: string;
  association_count: string | number;
  amount: string;
};
export function movementRows(rows: MovementRow[]) {
  const seen = new Set<string>(),
    totals = new Map<
      string,
      { captures: number; refunds: number; captured: string; refunded: string }
    >();
  const detail = rows.map((row) => {
    const key = row.kind + ":" + row.id;
    if (
      seen.has(key) ||
      !["capture", "refund"].includes(row.kind) ||
      Number(row.association_count) !== 1 ||
      !row.order_id ||
      !row.id ||
      !/^[a-z]{3}$/.test(row.currency) ||
      row.currency !== row.order_currency
    )
      throw Error("Ambiguous movement accounting");
    seen.add(key);
    const amount = decimal(row.amount);
    if (amount.startsWith("-")) throw Error("Invalid movement amount");
    const current = totals.get(row.currency) || {
      captures: 0,
      refunds: 0,
      captured: "0",
      refunded: "0",
    };
    if (row.kind === "capture") {
      current.captures++;
      current.captured = addDecimal(current.captured, amount);
    } else {
      current.refunds++;
      current.refunded = addDecimal(current.refunded, amount);
    }
    totals.set(row.currency, current);
    return [
      row.kind,
      row.id,
      new Date(row.event_at).toISOString(),
      row.order_id,
      String(row.display_id),
      row.currency,
      amount,
    ];
  });
  const summary = [...totals]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, v]) => [
      currency,
      String(v.captures),
      String(v.refunds),
      v.captured,
      v.refunded,
      addDecimal(v.captured, v.refunded === "0" ? "0" : "-" + v.refunded),
    ]);
  return { detail, summary };
}
type Result = ReturnType<typeof movementRows> & {
  cutoff: Date;
  range: ReturnType<typeof reportRange>;
  count: number;
};
/** Committed native capture/refund records by event creation time, not order creation date or provider bank settlement. */
export async function readMovementSnapshot(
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
    const range = reportRange(query, cutoff.toISOString()),
      limit = background ? BACKGROUND_REPORT_LIMIT : REPORT_LIMIT;
    const bindings: (string | Date | number)[] = [cutoff];
    let dateSql = "";
    if (range.start && range.end) {
      dateSql = " and e.event_at>=? and e.event_at<?";
      bindings.push(range.start, range.end);
    }
    bindings.push(limit + 1);
    const rows = (
      await trx.raw(
        `select e.kind,e.id,e.event_at,o.id as order_id,o.display_id,p.currency_code as currency,o.currency_code as order_currency,
    (select count(*) from order_payment_collection x where x.payment_collection_id=p.payment_collection_id and x.deleted_at is null) as association_count,
    coalesce(e.raw_amount->>'value',e.amount::text) as amount
    from (select 'capture'::text as kind,c.id,c.created_at as event_at,c.payment_id,c.amount,c.raw_amount from capture c where c.deleted_at is null
      union all select 'refund'::text as kind,f.id,f.created_at as event_at,f.payment_id,f.amount,f.raw_amount from refund f where f.deleted_at is null) e
    join payment p on p.id=e.payment_id and p.deleted_at is null
    join order_payment_collection l on l.payment_collection_id=p.payment_collection_id and l.deleted_at is null
    join "order" o on o.id=l.order_id and o.deleted_at is null and o.is_draft_order=false
    where e.event_at<? ${dateSql} order by e.event_at,e.kind,e.id limit ?`,
        bindings,
      )
    ).rows as MovementRow[];
    if (rows.length > limit)
      throw Error("Report too large: narrow the date range");
    return { cutoff, range, ...movementRows(rows), count: rows.length };
  });
  return result;
}
export async function generateMovementReport(
  scope: MedusaContainer,
  query: ReportQuery,
  background = false,
) {
  const result = await readMovementSnapshot(scope, query, background);
  const content = background
    ? await isolatedReportRender(result, query.format, "movements")
    : await renderMovementReport(result, query.format);
  return { content, cutoff: result.cutoff, count: result.count };
}
export async function renderMovementReport(
  result: Result,
  format: "csv" | "xlsx",
) {
  const metadata = [
    ["schema", MOVEMENT_VERSION],
    ["generated_at_utc", result.cutoff.toISOString()],
    ["timezone", result.range.timezone],
    ["preset", result.range.preset],
    ["from_inclusive_local", result.range.from || "all retained history"],
    ["through_inclusive_local", result.range.to || "snapshot cutoff"],
    ["start_inclusive_utc", result.range.start || "all retained history"],
    ["end_exclusive_utc", result.range.end || "snapshot cutoff"],
    [
      "recognition",
      "Committed native capture/refund creation timestamps; order creation time does not determine inclusion",
    ],
    [
      "metrics",
      "Capture/refund counts are event counts, NOT order counts. Net recorded amount = captured minus refunded; major units, no FX.",
    ],
    [
      "exclusions",
      "Draft/deleted orders, deleted payments/events/links and movements without live order links excluded; ambiguous links reject.",
    ],
    [
      "limitations",
      "Native accounting records, NOT provider/bank settlement, revenue, gross/net sales, profit or tax invoices. Missing history is not reconstructed. Refunds may exceed captures in a selected period.",
    ],
    ["rows", String(result.count)],
  ];
  const summaryHeader = [
    "currency",
    "capture_count",
    "refund_count",
    "captured_amount",
    "refunded_amount",
    "net_recorded_amount",
  ];
  const detailHeader = [
    "kind",
    "movement_id",
    "recorded_at_utc",
    "order_id",
    "display_id",
    "currency",
    "amount",
  ];
  if (format === "csv")
    return Buffer.from(
      csvDownload([
        ...metadata,
        [],
        ["currency_summary"],
        summaryHeader,
        ...result.summary,
        [],
        ["movement_details"],
        detailHeader,
        ...result.detail,
      ]),
      "utf8",
    );
  const book = new ExcelJS.Workbook();
  for (const [name, rows] of [
    ["Metadata", metadata],
    ["Currency summary", [summaryHeader, ...result.summary]],
    ["Movements", [detailHeader, ...result.detail]],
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
