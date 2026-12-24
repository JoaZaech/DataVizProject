// Q3: which source rose most when the last nuclear plants shut? Pure functions: rows in, plain data out.
import { scaleLinear } from "d3";

/** One day of the file, as read (MWh/day). `netExport` is null where the file has no value. */
export interface Row {
  date: string; // yyyy-mm-dd
  nuclear: number; lignite: number; hardCoal: number; gas: number;
  biomass: number; hydro: number; windOff: number; windOn: number; solar: number; otherRen: number; pumped: number;
  netExport: number | null;
}

export type SourceId = "nuclear" | "coal" | "renewables" | "gas" | "netImports";
export const SOURCES: SourceId[] = ["nuclear", "coal", "renewables", "gas", "netImports"];
export type Values = Record<SourceId, number | null>;

export type WindowId = "before" | "after";
export interface Window { id: WindowId; first: string; last: string } // both days included

/** The last three plants went off on this day; it is the last day of the "before" window. */
export const EXIT = "2023-04-15";
export const WINDOWS: Window[] = [
  { id: "before", first: "2022-04-16", last: EXIT },
  { id: "after", first: "2023-04-16", last: "2024-04-15" },
];

export interface Day { date: string; values: Values } // GWh/day

/** The one place each source is defined. */
export const buildDays = (rows: Row[]): Day[] =>
  rows.map((r) => ({
    date: r.date,
    values: {
      nuclear: r.nuclear / 1000,
      coal: (r.lignite + r.hardCoal) / 1000,
      renewables: (r.biomass + r.hydro + r.windOff + r.windOn + r.solar + r.otherRen + r.pumped) / 1000,
      gas: r.gas / 1000,
      netImports: r.netExport === null ? null : -r.netExport / 1000,
    },
  }));

/** Mean per day of every source; days without a value are left out; no day at all gives null. */
export function means(days: Day[]): Values {
  const out = {} as Values;
  for (const id of SOURCES) {
    let sum = 0, n = 0;
    for (const d of days) {
      const v = d.values[id];
      if (v !== null) { sum += v; n++; }
    }
    out[id] = n ? sum / n : null;
  }
  return out;
}

export const inWindow = (days: Day[], w: Window) => days.filter((d) => d.date >= w.first && d.date <= w.last);

export const windowMeans = (days: Day[]): Record<WindowId, Values> =>
  Object.fromEntries(WINDOWS.map((w) => [w.id, means(inWindow(days, w))])) as Record<WindowId, Values>;

export interface Change { id: SourceId; before: number | null; after: number | null; change: number | null }

/** Mean after minus mean before. Nuclear (what was lost) first, then the candidates by rise, largest first. */
export function changes(days: Day[]): Change[] {
  const m = windowMeans(days);
  const rows = SOURCES.map((id) => {
    const before = m.before[id], after = m.after[id];
    return { id, before, after, change: before === null || after === null ? null : after - before };
  });
  const [lost, ...candidates] = rows;
  return [lost, ...candidates.sort((a, b) => (b.change ?? -Infinity) - (a.change ?? -Infinity))];
}

export interface Month { month: string; start: number; mid: number; end: number; values: Values } // ms, UTC; end = start of the next month

export const utc = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** Mean per day of each source in each calendar month, each placed mid-month. */
export function monthly(days: Day[]): Month[] {
  const byMonth = new Map<string, Day[]>();
  for (const d of days) {
    const key = d.date.slice(0, 7);
    const list = byMonth.get(key);
    if (list) list.push(d);
    else byMonth.set(key, [d]);
  }
  return [...byMonth].sort(([a], [b]) => a.localeCompare(b)).map(([month, list]) => {
    const [y, m] = month.split("-").map(Number);
    const start = Date.UTC(y, m - 1, 1), end = Date.UTC(y, m, 1);
    return { month, start, end, mid: (start + end) / 2, values: means(list) };
  });
}

/** The windows that hold days of this month; April 2023 lies in both. */
export const windowsOfMonth = (m: Month): Window[] =>
  WINDOWS.filter((w) => utc(w.first) < m.end && utc(w.last) >= m.start);

/**
 * Domain of an axis that starts from zero. With `step`, rounded outward to it first; then d3's nice(5),
 * which is what the page kit applies again. Doing it here means the kit changes nothing, so a row
 * can be sized from the span it will really show.
 */
export function zeroDomain(values: (number | null)[], step?: number): [number, number] {
  const seen = values.filter((v): v is number => v !== null);
  let lo = Math.min(0, ...seen), hi = Math.max(0, ...seen);
  if (step) [lo, hi] = [Math.floor(lo / step) * step || 0, Math.ceil(hi / step) * step || 0];
  if (lo === hi) hi = lo + (step ?? 1);
  return scaleLinear().domain([lo, hi]).nice(5).domain() as [number, number];
}

/** One course panel's level domain: from its monthly levels and window means, rounded outward to 100. */
export function levelDomain(id: SourceId, months: Month[], m: Record<WindowId, Values>): [number, number] {
  return zeroDomain([...months.map((d) => d.values[id]), m.before[id], m.after[id]], 100);
}
