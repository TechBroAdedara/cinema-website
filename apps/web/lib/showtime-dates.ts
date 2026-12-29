export function cinemaDateKey(value: Date | string, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function shiftDate(key: string, days: number): string {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function dateLabel(key: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-NG", { ...options, timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
}

// Cover all UTC offsets, including daylight-saving transitions. Filter to the
// cinema's local date after fetching the bounded range.
export function dateQueryRange(key: string) {
  return { from: `${shiftDate(key, -1)}T00:00:00.000Z`, to: `${shiftDate(key, 2)}T00:00:00.000Z` };
}
