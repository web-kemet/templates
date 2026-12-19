import type { MedusaContainer } from "@medusajs/framework/types";
import {
  readAccountingSnapshot,
  METRICS,
  addDecimal,
  type ReportQuery,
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
  const movements = await readMovementSnapshot(scope, {
    ...query,
    dataset: "movements",
  });
  const days = new Map<
    string,
    { date: string; currency: string; orders: number; totals: string[] }
  >();
  const states = new Map<string, number>();
  // Detail contract: order_id, display_id, created_at, status, currency, ...METRICS.
  for (const row of accounting.detail) {
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: accounting.range.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(row[2]));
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
    daily: [...days.values()].sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.currency.localeCompare(b.currency),
    ),
    statuses: [...states]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([status, count]) => ({ status, count })),
    range: accounting.range,
    limit: 5000,
  };
}
