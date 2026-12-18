const { Temporal } = require("@js-temporal/polyfill");
const PRESETS = [
  "today",
  "yesterday",
  "last7",
  "last30",
  "month",
  "previous-month",
  "ytd",
  "custom",
  "all",
];
// Shared by the dashboard preview and backend query: never use host-local Date arithmetic.
function reportRange(raw, now = new Date().toISOString()) {
  if (
    !raw ||
    Object.keys(raw).some(
      (k) =>
        !["format", "from", "to", "timezone", "preset", "dataset"].includes(k),
    )
  )
    throw Error("Invalid filters");
  for (const [key, value] of Object.entries(raw))
    if (typeof value !== "string" || value.length > 80)
      throw Error("Invalid " + key);
  if (
    raw.dataset !== undefined &&
    !["accounting", "movements"].includes(raw.dataset)
  )
    throw Error("Invalid dataset");
  const timezone = raw.timezone || "UTC";
  // Only named timezones, not offset-only strings or timezone annotations.
  if (!/^[A-Za-z][A-Za-z0-9_+\-/]{0,79}$/.test(timezone))
    throw Error("Invalid timezone");
  const today = Temporal.Instant.from(now)
    .toZonedDateTimeISO(timezone)
    .toPlainDate();
  const preset = raw.preset || (raw.from || raw.to ? "custom" : "all");
  if (!PRESETS.includes(preset)) throw Error("Invalid preset");
  const date = (v) => {
    if (
      typeof v !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
      v < "0001-01-01"
    )
      throw Error("Invalid date");
    return Temporal.PlainDate.from(v, { overflow: "reject" });
  };
  let from, to;
  if (preset === "custom") {
    from = date(raw.from);
    to = date(raw.to);
    if (Temporal.PlainDate.compare(from, to) > 0) throw Error("Reversed dates");
  } else {
    if (raw.from || raw.to) throw Error("Dates require custom preset");
    switch (preset) {
      case "today":
        from = to = today;
        break;
      case "yesterday":
        from = to = today.subtract({ days: 1 });
        break;
      case "last7":
        from = today.subtract({ days: 6 });
        to = today;
        break;
      case "last30":
        from = today.subtract({ days: 29 });
        to = today;
        break;
      case "month":
        from = today.with({ day: 1 });
        to = today;
        break;
      case "previous-month":
        to = today.with({ day: 1 }).subtract({ days: 1 });
        from = to.with({ day: 1 });
        break;
      case "ytd":
        from = today.with({ month: 1, day: 1 });
        to = today;
        break;
      case "all":
        return { preset, timezone };
    }
  }
  // PlainDate.toZonedDateTime uses the real start of day, including midnight DST gaps.
  const start = from.toZonedDateTime(timezone);
  const last = to.toZonedDateTime(timezone);
  // A wholly skipped date must not silently become a different selected date.
  if (!start.toPlainDate().equals(from) || !last.toPlainDate().equals(to))
    throw Error("Selected date does not exist in timezone");
  const end = to.add({ days: 1 }).toZonedDateTime(timezone);
  return {
    preset,
    timezone,
    from: from.toString(),
    to: to.toString(),
    start: start.toInstant().toString(),
    end: end.toInstant().toString(),
  };
}
exports.REPORT_PRESETS = Object.freeze(PRESETS);
exports.reportRange = reportRange;
