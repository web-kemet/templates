export type ReportPreset =
  | "today"
  | "yesterday"
  | "last7"
  | "last30"
  | "month"
  | "previous-month"
  | "ytd"
  | "custom"
  | "all";
export type ReportRange = {
  preset: ReportPreset;
  timezone: string;
  from?: string;
  to?: string;
  start?: string;
  end?: string;
};
export const REPORT_PRESETS: readonly ReportPreset[];
export function reportRange(
  raw: Record<string, unknown>,
  now?: string,
): ReportRange;
