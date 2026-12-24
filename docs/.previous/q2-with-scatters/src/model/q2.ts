// Q2: the computations only. Rows in, plain data out; no DOM, pixels or colours. Definitions: docs/encoding/q2.md.
import * as d3 from "d3";

export const BAND: [number, number] = [0.1, 0.9]; // percentiles of all loaded daily prices that count as normal

/** What moves with the price. A driver is set by weather or consumers; a response is switched on or bought because of the price. */
export const FACTORS = [
  { id: "residual", label: "Demand − wind and solar", driver: true },
  { id: "wind", label: "Wind", driver: true },
  { id: "load", label: "Demand", driver: true },
  { id: "solar", label: "Solar", driver: true },
  { id: "coal", label: "Coal", driver: false },
  { id: "gas", label: "Gas", driver: false },
  { id: "imports", label: "Net imports", driver: false },
] as const;
export type FactorId = (typeof FACTORS)[number]["id"];

export type Row = { t: number; price: number } & Record<FactorId, number>; // t: UTC ms; price €/MWh; factors GWh per day
export interface Level { value: number; t: number }
export interface Month { key: string; mid: number; price: number; high: Level } // high: the month's dearest day

const num = (s: string | undefined) => (s === undefined || s === "" ? NaN : Number(s));
export function parseRows(text: string): Row[] {
  const rows = d3.csvParse(text).map((r) => {
    const gwh = (...columns: string[]) => d3.sum(columns, (c) => num(r[c])) / 1000;
    // d3.sum reads a missing value as zero, so a gap is checked for first
    const of = (...columns: string[]) => (columns.some((c) => Number.isNaN(num(r[c]))) ? NaN : gwh(...columns));
    return {
      t: Date.parse(`${r.date}T00:00:00Z`),
      price: num(r["price_Germany/Luxembourg"]),
      residual: of("load_Residual load"),
      wind: of("gen_Wind onshore", "gen_Wind offshore"),
      load: of("load_grid load"),
      solar: of("gen_Photovoltaics"),
      coal: of("gen_Lignite", "gen_Hard coal"),
      gas: of("gen_Fossil gas"),
      imports: -of("flow_Net export"),
    };
  });
  return d3.sort(rows, (r) => r.t);
}

export const monthKey = (t: number) => new Date(t).toISOString().slice(0, 7);

export function monthly(rows: Row[]): Month[] {
  return d3.groups(rows.filter((r) => !Number.isNaN(r.price)), (r) => monthKey(r.t)).map(([key, days]) => {
    const start = Date.parse(`${key}-01T00:00:00Z`), end = d3.utcMonth.offset(new Date(start), 1).getTime();
    const top = days[d3.maxIndex(days, (d) => d.price)];
    return { key, mid: (start + end) / 2, price: d3.mean(days, (d) => d.price)!, high: { value: top.price, t: top.t } };
  });
}

/** Pearson correlation over the pairs where both values are there. */
export function correlation(pairs: [number, number][]) {
  const there = pairs.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  const x = d3.mean(there, (p) => p[0])!, y = d3.mean(there, (p) => p[1])!;
  return d3.sum(there, ([a, b]) => (a - x) * (b - y)) / Math.sqrt(d3.sum(there, ([a]) => (a - x) ** 2) * d3.sum(there, ([, b]) => (b - y) ** 2));
}

export interface Correlation { id: FactorId; label: string; driver: boolean; r: number; years: { year: number; r: number }[] }

/** Each factor's correlation with the daily price, per year and averaged over the years: one year's fuel prices can't
 *  then pose as a relation. Drivers first, each group strongest first. */
export function correlations(rows: Row[]): Correlation[] {
  const byYear = d3.groups(rows, (r) => new Date(r.t).getUTCFullYear());
  const all = FACTORS.map((f) => {
    const years = byYear.map(([year, days]) => ({ year, r: correlation(days.map((d) => [d[f.id], d.price])) }));
    return { ...f, years, r: d3.mean(years, (y) => y.r)! };
  });
  return d3.sort(all, (c) => !c.driver, (c) => -Math.abs(c.r));
}

export interface Analysis { rows: Row[]; months: Month[]; low: number; high: number; correlations: Correlation[] }

export function analyse(rows: Row[]): Analysis {
  const p = rows.map((r) => r.price);
  return { rows, months: monthly(rows), low: d3.quantile(p, BAND[0])!, high: d3.quantile(p, BAND[1])!, correlations: correlations(rows) };
}

/** The price axis of the course holds zero, the whole area and every shown price. */
export function priceDomain(a: Analysis, shown: { month: boolean; high: boolean }): [number, number] {
  const values = [0, a.low, a.high, ...a.months.flatMap((m) => [...(shown.month ? [m.price] : []), ...(shown.high ? [m.high.value] : [])])];
  return d3.extent(values) as [number, number];
}
