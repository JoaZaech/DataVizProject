// The one period every page shares. A pick at any grain (year, month, run of months, day) sets the coarser ones,
// so each page reads it at the grain it has. No imports: it runs under node --test.
export type Patch = Record<string, string | number | null | undefined>;

/** Given what a page just chose, fill in the other period keys so all pages agree. */
export function syncPeriod(patch: Patch): Patch {
  const { day, month, months, year } = patch;
  if (day) return { ...patch, month: String(day).slice(0, 7), months: `${String(day).slice(0, 7)}:${String(day).slice(0, 7)}`, year: String(day).slice(0, 4) };
  if (month) return { ...patch, day: null, months: `${month}:${month}`, year: String(month).slice(0, 4) };
  if (months) {
    const [a, b] = String(months).split(":");
    return { ...patch, day: null, month: a === b ? a : null, year: a.slice(0, 4) === b.slice(0, 4) ? a.slice(0, 4) : null };
  }
  if ("year" in patch) return { ...patch, day: null, month: null, months: null, year };
  // a finer pick cleared on its page: drop the others too, the year stays
  if ("day" in patch || "month" in patch || "months" in patch) return { ...patch, day: null, month: null, months: null };
  return patch;
}

/** First and last day of the chosen period, both included. null: all the data. */
export function bounds(get: (key: string) => string | null): { from: string; to: string; grain: "day" | "month" | "months" | "year" } | null {
  const day = get("day"), month = get("month"), months = get("months"), year = get("year");
  const lastOf = (m: string) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).toISOString().slice(0, 10);
  if (day && /^\d{4}-\d\d-\d\d$/.test(day)) return { from: day, to: day, grain: "day" };
  if (month && /^\d{4}-\d\d$/.test(month)) return { from: `${month}-01`, to: lastOf(month), grain: "month" };
  if (months && /^\d{4}-\d\d:\d{4}-\d\d$/.test(months)) {
    const [a, b] = months.split(":");
    return { from: `${a}-01`, to: lastOf(b), grain: "months" };
  }
  if (year && /^\d{4}$/.test(year)) return { from: `${year}-01-01`, to: `${year}-12-31`, grain: "year" };
  return null;
}

/** The previous or next day, month or year, as a patch. A run of months has no neighbour. */
export function step(get: (key: string) => string | null, by: -1 | 1, first: number, last: number): Patch | null {
  const b = bounds(get);
  if (!b || b.grain === "months") return null;
  const d = new Date(`${b.from}T00:00:00Z`);
  if (b.grain === "day") d.setUTCDate(d.getUTCDate() + by);
  else if (b.grain === "month") d.setUTCMonth(d.getUTCMonth() + by);
  else d.setUTCFullYear(d.getUTCFullYear() + by);
  if (d.getUTCFullYear() < first || d.getUTCFullYear() > last) return null;
  const iso = d.toISOString();
  return b.grain === "day" ? { day: iso.slice(0, 10) } : b.grain === "month" ? { month: iso.slice(0, 7) } : { year: iso.slice(0, 4) };
}

/** A stretch of time in ms, end excluded: what the board's linked charts show. */
export type Window = [number, number];

/** The stretch a pick covers, or null when the pick clears it. A single day widens to its month, so monthly charts follow. */
export function windowOf(patch: Patch): Window | null {
  const b = bounds((k) => (patch[k] === null || patch[k] === undefined ? null : String(patch[k])));
  if (!b) return null;
  const from = b.grain === "day" ? `${b.from.slice(0, 7)}-01` : b.from;
  const last = new Date(`${b.to}T00:00:00Z`);
  const end = b.grain === "day" ? Date.UTC(last.getUTCFullYear(), last.getUTCMonth() + 1, 1) : last.getTime() + 864e5;
  return [Date.parse(`${from}T00:00:00Z`), end];
}

/** The period keys that say this stretch, as a page would have set them. */
export function periodOf([a, b]: Window): { day: null; month: string | null; months: string | null; year: string | null } {
  const from = new Date(a).toISOString().slice(0, 7), to = new Date(b - 1).toISOString().slice(0, 7);
  const year = from.slice(0, 4) === to.slice(0, 4) ? from.slice(0, 4) : null;
  const whole = year !== null && from.endsWith("-01") && to.endsWith("-12");
  return { day: null, month: from === to ? from : null, months: whole ? null : `${from}:${to}`, year };
}

export const yearsIn = ([a, b]: Window) => {
  const first = new Date(a).getUTCFullYear(), last = new Date(b - 1).getUTCFullYear();
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
};
