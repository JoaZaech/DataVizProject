// Q2: the computations only. Rows in, plain data out; no DOM, pixels or colours. Definitions: docs/encoding/q2.md.
import * as d3 from "d3";

export const RUN = 3;          // months in a row at or below the line that end a stretch above it
export const DEFAULT_AT = 0.75; // the line starts at this share of days, and can be dragged

export const COUNTRIES = ["Austria", "Belgium", "Czech Republic", "Denmark", "France", "Luxembourg", "Netherlands", "Norway", "Poland", "Sweden", "Switzerland"] as const;

// t: UTC ms; prices €/MWh; energy GWh per day; …Value: €M per day at the German day-ahead price
const FIELDS = ["price", "neighbours", "demand", "windsolar", "nuclear", "coal", "gas", "imports", "exports", "demandValue", "importValue", "exportValue"] as const;
export type Field = (typeof FIELDS)[number];
export type Country = (typeof COUNTRIES)[number];
export type Row = { t: number } & Record<Field | Country, number>; // a country: imports from it
export type Month = Row & { key: string; end: number; high: { value: number; t: number } }; // t: mid-month; fields: daily means

const num = (s: string | undefined) => (s === undefined || s === "" ? NaN : Number(s));
export function parseRows(text: string): Row[] {
  const rows = d3.csvParse(text).map((r) => {
    // a missing value stays missing: d3.sum alone would read it as zero
    const of = (...columns: string[]) => (columns.some((c) => Number.isNaN(num(r[c]))) ? NaN : d3.sum(columns, (c) => num(r[c])) / 1000);
    const price = num(r["price_Germany/Luxembourg"]), demand = of("load_grid load");
    const from = Object.fromEntries(COUNTRIES.map((c) => [c, -of(`flow_${c} (import)`) || 0])) as Record<Country, number>; // negative in the file
    const imports = d3.sum(COUNTRIES, (c) => from[c]), exports = of(...COUNTRIES.map((c) => `flow_${c} (export)`));
    return {
      t: Date.parse(`${r.date}T00:00:00Z`),
      price,
      neighbours: num(r["price_∅ DE/LU neighbours"]),
      demand,
      windsolar: of("gen_Wind onshore", "gen_Wind offshore", "gen_Photovoltaics"),
      nuclear: of("gen_Nuclear"),
      coal: of("gen_Lignite", "gen_Hard coal"),
      gas: of("gen_Fossil gas"),
      imports, exports,
      demandValue: (demand * price) / 1000, // GWh × €/MWh = thousand €
      importValue: (imports * price) / 1000,
      exportValue: (exports * price) / 1000,
      ...from,
    };
  });
  return d3.sort(rows, (r) => r.t);
}

export const monthKey = (t: number) => new Date(t).toISOString().slice(0, 7);
export const means = (days: Row[]) =>
  Object.fromEntries([...FIELDS, ...COUNTRIES].map((f) => [f, d3.mean(days, (d) => d[f]) ?? NaN])) as Record<Field | Country, number>;

export function monthly(rows: Row[]): Month[] {
  return d3.groups(rows, (r) => monthKey(r.t)).map(([key, days]) => {
    const start = Date.parse(`${key}-01T00:00:00Z`), end = d3.utcMonth.offset(new Date(start), 1).getTime();
    const top = days[d3.maxIndex(days, (d) => d.price)];
    return { key, t: (start + end) / 2, end, ...means(days), high: { value: top.price, t: top.t } };
  });
}

export const shareBelow = (rows: Row[], line: number) => d3.mean(rows, (r) => (r.price < line ? 1 : 0))!;

export interface Stretch { first: Month; last: Month }

/** Stretches of months above the line. A stretch ends only after RUN months in a row at or below it. */
export function stretches(months: Month[], line: number, run = RUN): Stretch[] {
  const out: (Stretch & { at: number })[] = [];
  months.forEach((m, i) => {
    if (!(m.price > line)) return;
    const open = out[out.length - 1];
    if (open && i - open.at - 1 < run) Object.assign(open, { last: m, at: i });
    else out.push({ first: m, last: m, at: i });
  });
  return out.map(({ first, last }) => ({ first, last }));
}

export const daysIn = (rows: Row[], s: Stretch) => rows.filter((r) => monthKey(r.t) >= s.first.key && monthKey(r.t) <= s.last.key);

/** The stretch that holds the dearest month, with its figures. Null when no month is above the line. */
export function crisisAt(a: Analysis, line: number) {
  const all = stretches(a.months, line);
  const top = a.months[d3.maxIndex(a.months, (m) => m.price)];
  const main = all.find((s) => s.first.key <= top.key && top.key <= s.last.key);
  if (!main) return { all, main: null };
  const days = daysIn(a.rows, main), before = d3.mean(a.before, (d) => d.price)!;
  return {
    all,
    main: {
      ...main, days,
      months: a.months.indexOf(main.last) - a.months.indexOf(main.first) + 1,
      price: d3.mean(days, (d) => d.price)!,
      above: days.filter((d) => d.price > line).length,
      extra: d3.sum(days, (d) => (d.demand * (d.price - before)) / 1e6), // € billion
    },
  };
}

// What has to be covered by fuel-burning plants, water and imports.
const gap = (r: Row) => r.demand - r.windsolar - r.nuclear;

/** € per MWh that one more GWh of gap added to a day's price, comparing days inside the same month. */
export function sensitivity(days: Row[]) {
  let xy = 0, xx = 0;
  for (const [, month] of d3.groups(days.filter((d) => Number.isFinite(d.price) && Number.isFinite(gap(d))), (d) => monthKey(d.t))) {
    const x = d3.mean(month, gap)!, y = d3.mean(month, (d) => d.price)!;
    for (const d of month) { xy += (gap(d) - x) * (d.price - y); xx += (gap(d) - x) ** 2; }
  }
  return xx ? xy / xx : 0;
}

export interface Step { key: "demand" | "windsolar" | "nuclear" | "rest"; gwh: number | null; euro: number }

/** The price of `days` set against `base`: what the changes in demand, wind + solar and nuclear would have done at
 *  `beta`, and what is left over. It is an estimate: the four steps add up to the difference by construction. */
export function breakdown(days: Row[], base: Row[], beta: number) {
  const now = means(days), was = means(base);
  const parts = (["demand", "windsolar", "nuclear"] as const).map((key): Step => {
    const gwh = now[key] - was[key];
    return { key, gwh, euro: (key === "demand" ? beta : -beta) * gwh };
  });
  const rest = now.price - was.price - d3.sum(parts, (p) => p.euro);
  return { from: was.price, to: now.price, beta, steps: [...parts, { key: "rest", gwh: null, euro: rest } as Step] };
}

export interface Analysis {
  rows: Row[];
  months: Month[];
  before: Row[];  // the days before the first month above the median daily price
  beta: number;   // sensitivity in those days
  start: number;  // where the line starts, €/MWh, to the nearest 5
}

export function analyse(rows: Row[]): Analysis {
  const months = monthly(rows), p = rows.map((r) => r.price);
  const median = d3.median(p)!;
  const calm = Math.max(1, months.findIndex((m) => m.price > median));
  const before = rows.filter((r) => monthKey(r.t) < months[calm].key);
  return { rows, months, before, beta: sensitivity(before), start: Math.round(d3.quantile(p, DEFAULT_AT)! / 5) * 5 };
}
