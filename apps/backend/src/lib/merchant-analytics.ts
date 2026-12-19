import type { MedusaContainer } from "@medusajs/framework/types";
import {
  readAccountingSnapshot,
  METRICS,
  addDecimal,
  type ReportQuery,
  REPORT_LIMIT,
} from "./merchant-reports";
import { readMovementSnapshot } from "./merchant-movement-report";
/** Actual retained accounting, not invented gross/net sales, profit or provider settlement. */
export async function merchantAnalytics(
  scope: MedusaContainer,
  query: ReportQuery,
) {
  const accounting = await readAccountingSnapshot(scope, {
    ...query,
    dataset: "accounting",
  });
  // Resolve relative calendar presets once. Separate snapshots may straddle local
  // midnight, but must never silently select different days.
  const { from: _from, to: _to, ...movementQuery } = query;
  const movements = await readMovementSnapshot(scope, {
    ...movementQuery,
    timezone: accounting.range.timezone,
    preset: accounting.range.from ? "custom" : "all",
    ...(accounting.range.from && accounting.range.to
      ? { from: accounting.range.from, to: accounting.range.to }
      : {}),
    dataset: "movements",
  });
  return {
    accounting: {
      generated_at: accounting.cutoff.toISOString(),
      count: accounting.count,
      summary: accounting.summary,
    },
    movements: {
      generated_at: movements.cutoff.toISOString(),
      count: movements.count,
      summary: movements.summary,
    },
    ...analyticsBreakdown(accounting.detail, accounting.range.timezone),
    range: accounting.range,
    limit: REPORT_LIMIT,
  };
}

/** Breakdown of the same validated accounting rows used by CSV/XLSX exports. */
export function analyticsBreakdown(detail: string[][], timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const days = new Map<
    string,
    { date: string; currency: string; orders: number; totals: string[] }
  >();
  const states = new Map<string, number>();
  // Detail contract: order_id, display_id, created_at, status, currency, ...METRICS.
  for (const row of detail) {
    const date = formatter.format(new Date(row[2]));
    const currency = row[4],
      key = date + ":" + currency;
    const day = days.get(key) || {
      date,
      currency,
      orders: 0,
      totals: METRICS.map(() => "0"),
    };
    day.orders++;
    day.totals = day.totals.map((v, i) => addDecimal(v, row[5 + i]));
    days.set(key, day);
    states.set(row[3], (states.get(row[3]) || 0) + 1);
  }
  return {
    daily: [...days.values()].sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.currency.localeCompare(b.currency),
    ),
    statuses: [...states]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([status, count]) => ({ status, count })),
  };
}
