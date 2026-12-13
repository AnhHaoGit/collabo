/* Calendar days in a campaign's own time zone. */

/** Campaigns made before they had a time zone follow Vietnam. */
export const DEFAULT_ZONE = "Asia/Ho_Chi_Minh";

export function isZone(zone: unknown): zone is string {
  if (typeof zone !== "string" || !zone) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export const zoneOf = (fields: { overview: { timezone?: string } }): string => fields.overview.timezone || DEFAULT_ZONE;

/** yyyy-mm-dd of a moment, as the clock on the wall shows it there. */
export function dayIn(zone: string, date: Date = new Date()): string {
  return date.toLocaleDateString("en-CA", { timeZone: zone });
}

function offsetAt(zone: string, at: number): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(at));
  const of = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(of("year"), of("month") - 1, of("day"), of("hour"), of("minute"), of("second")) - Math.floor(at / 1000) * 1000;
}

/** The moment a yyyy-mm-dd day begins there. */
export function startOfDay(day: string, zone: string): Date {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  const first = midnight - offsetAt(zone, midnight);
  /* The clock may change between the first guess and midnight. */
  const start = new Date(midnight - offsetAt(zone, first));
  /* In some places the clock jumps from 23:59 to 01:00 that night. */
  return dayIn(zone, start) < day ? new Date(start.getTime() + 3_600_000) : start;
}

/* Places that write 3/4/2026 for the 4th of March. */
const MONTH_FIRST = new Set(["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "Pacific/Pago_Pago"]);
export const writesMonthFirst = (zone: string) => MONTH_FIRST.has(zone);
