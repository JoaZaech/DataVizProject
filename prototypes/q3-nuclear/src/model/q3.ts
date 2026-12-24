// Q3: what changed when the last nuclear plants shut? Pure functions: rows in, plain data out.

export const COUNTRIES = ["France", "Switzerland", "Austria", "Netherlands", "Denmark", "Czech Republic", "Luxembourg", "Sweden", "Poland", "Norway", "Belgium"] as const;
export type Country = (typeof COUNTRIES)[number];

/** One day of the file, as read (MWh/day). `netExport` and a country are null where the file has no value. */
export interface Row {
  date: string; // yyyy-mm-dd
  nuclear: number; lignite: number; hardCoal: number; gas: number; otherConv: number;
  biomass: number; hydro: number; windOff: number; windOn: number; solar: number; otherRen: number; pumped: number;
  load: number;
  netExport: number | null;
  countries: Record<Country, number | null>; // export + import (import is negative in the file)
}

export const LABEL = {
  nuclear: "Nuclear", coal: "Coal", lignite: "Lignite", hardCoal: "Hard coal", gas: "Gas", otherConv: "Other conventional",
  renewables: "Renewables", windOn: "Wind onshore", windOff: "Wind offshore", solar: "Solar", hydro: "Hydro",
  biomass: "Biomass", pumped: "Pumped storage", otherRen: "Other renewable", netImports: "Net imports", load: "Demand (grid load)",
};
export type SourceId = keyof typeof LABEL;
export type SeriesId = SourceId | Country;
export const label = (id: SeriesId) => LABEL[id as SourceId] ?? id;
export const PARTS: Partial<Record<SourceId, SourceId[]>> = {
  coal: ["lignite", "hardCoal"],
  renewables: ["windOn", "windOff", "solar", "hydro", "biomass", "pumped", "otherRen"],
};
/** What is stacked into supply, bottom first. */
export const STACK: SourceId[] = ["nuclear", "coal", "gas", "otherConv", "renewables", "netImports"];
export type Values = Record<SeriesId, number | null>;

export type WindowId = "before" | "after";
export interface Window { id: WindowId; first: string; last: string } // both days included

/** The last three plants went off on this day; it is the last day of the "before" window. */
export const EXIT = "2023-04-15";
export const WINDOWS: Window[] = [
  { id: "before", first: "2022-04-16", last: EXIT },
  { id: "after", first: "2023-04-16", last: "2024-04-15" },
];

export interface Day { date: string; values: Values } // GWh/day

const gwh = (v: number | null) => (v === null ? null : v / 1000);

/** The one place each series is defined. */
export const buildDays = (rows: Row[]): Day[] =>
  rows.map((r) => ({
    date: r.date,
    values: {
      nuclear: r.nuclear / 1000,
      coal: (r.lignite + r.hardCoal) / 1000,
      lignite: r.lignite / 1000,
      hardCoal: r.hardCoal / 1000,
      gas: r.gas / 1000,
      otherConv: r.otherConv / 1000,
      renewables: (r.biomass + r.hydro + r.windOff + r.windOn + r.solar + r.otherRen + r.pumped) / 1000,
      windOn: r.windOn / 1000,
      windOff: r.windOff / 1000,
      solar: r.solar / 1000,
      hydro: r.hydro / 1000,
      biomass: r.biomass / 1000,
      pumped: r.pumped / 1000,
      otherRen: r.otherRen / 1000,
      netImports: gwh(r.netExport === null ? null : -r.netExport),
      load: r.load / 1000,
      ...(Object.fromEntries(COUNTRIES.map((c) => [c, gwh(r.netExport === null || r.countries[c] === null ? null : -r.countries[c]!)])) as Record<Country, number | null>),
    },
  }));

/** Mean per day of every series; days without a value are left out; no day at all gives null. */
export function means(days: Day[]): Values {
  const out = {} as Values;
  for (const id of Object.keys(days[0]?.values ?? {}) as SeriesId[]) {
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

export interface Change { id: SeriesId; before: number | null; after: number | null; change: number | null }

export function changes(days: Day[]): Record<SeriesId, Change> {
  const [b, a] = WINDOWS.map((w) => means(inWindow(days, w)));
  return Object.fromEntries((Object.keys(b) as SeriesId[]).map((id) =>
    [id, { id, before: b[id], after: a[id], change: b[id] === null || a[id] === null ? null : a[id]! - b[id]! }])) as Record<SeriesId, Change>;
}

const byRise = (c: Record<SeriesId, Change>) => (p: SeriesId, q: SeriesId) => (c[q].change ?? -Infinity) - (c[p].change ?? -Infinity);

/** Nuclear (what was lost) first, then the rest of supply by rise, each followed by its parts, then demand. */
export function sourceRows(c: Record<SeriesId, Change>): { id: SourceId; part: boolean }[] {
  const groups: SourceId[] = ["nuclear", ...STACK.filter((id) => id !== "nuclear").sort(byRise(c)), "load"];
  return groups.flatMap((id) => [{ id, part: false }, ...[...(PARTS[id] ?? [])].sort(byRise(c)).map((p) => ({ id: p as SourceId, part: true }))]);
}

export const countryRows = (c: Record<SeriesId, Change>): Country[] => [...COUNTRIES].sort(byRise(c));

export const utc = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const DAY = 86_400_000;

export type Interval = "month" | "week" | "day";
/** `from`/`to`: days since the window's first day, so the two windows share one calendar axis. */
export interface Bucket { first: string; last: string; from: number; to: number; values: Values }

export function buckets(days: Day[], w: Window, interval: Interval): Bucket[] {
  const list = inWindow(days, w);
  const groups = new Map<string | number, Day[]>();
  list.forEach((d, i) => {
    // 52 weeks: the one or two days left over join the last week instead of making a stub
    const key = interval === "day" ? d.date : interval === "month" ? d.date.slice(0, 7) : Math.min(51, Math.floor(i / 7));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(d);
  });
  return [...groups.values()].map((g) => {
    const first = g[0].date, last = g[g.length - 1].date;
    const from = (utc(first) - utc(w.first)) / DAY;
    return { first, last, from, to: from + g.length, values: means(g) };
  });
}

/** Domain of an axis that holds zero, rounded outward to `step`. */
export function zeroDomain(values: (number | null)[], step: number): [number, number] {
  const seen = values.filter((v): v is number => v !== null);
  const lo = Math.floor(Math.min(0, ...seen) / step) * step || 0, hi = Math.ceil(Math.max(0, ...seen) / step) * step || 0;
  return lo === hi ? [lo, lo + step] : [lo, hi];
}
