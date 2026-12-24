// Q2: the computations only. Rows in, plain data out; no DOM, pixels or colours. Definitions: docs/encoding/q2.md.
import * as d3 from "d3";

export const NORMAL: [number, number] = [0.1, 0.9]; // percentiles of all loaded daily prices that count as normal
export const RUN = 3;                               // months inside that range, in a row, end the crisis

// t: UTC ms; prices €/MWh; the rest GWh per day. residual: demand not covered by wind and solar; france: net exports to it
const FIELDS = ["price", "neighbours", "demand", "windsolar", "residual", "coal", "gas", "nuclear", "exports", "france"] as const;
export type Field = (typeof FIELDS)[number];
export type Row = { t: number } & Record<Field, number>;
export type Month = Row & { key: string; end: number; high: { value: number; t: number } }; // t: mid-month; fields: daily means

const num = (s: string | undefined) => (s === undefined || s === "" ? NaN : Number(s));
export function parseRows(text: string): Row[] {
  const rows = d3.csvParse(text).map((r) => {
    // a missing value stays missing: d3.sum alone would read it as zero
    const of = (...columns: string[]) => (columns.some((c) => Number.isNaN(num(r[c]))) ? NaN : d3.sum(columns, (c) => num(r[c])) / 1000);
    return {
      t: Date.parse(`${r.date}T00:00:00Z`),
      price: num(r["price_Germany/Luxembourg"]),
      neighbours: num(r["price_∅ DE/LU neighbours"]),
      demand: of("load_grid load"),
      windsolar: of("gen_Wind onshore", "gen_Wind offshore", "gen_Photovoltaics"),
      residual: of("load_Residual load"),
      coal: of("gen_Lignite", "gen_Hard coal"),
      gas: of("gen_Fossil gas"),
      nuclear: of("gen_Nuclear"),
      exports: of("flow_Net export"),
      france: of("flow_France (export)", "flow_France (import)"), // imports are negative in the file
    };
  });
  return d3.sort(rows, (r) => r.t);
}

export const monthKey = (t: number) => new Date(t).toISOString().slice(0, 7);
const means = (days: Row[]) => Object.fromEntries(FIELDS.map((f) => [f, d3.mean(days, (d) => d[f]) ?? NaN])) as Record<Field, number>;

export function monthly(rows: Row[]): Month[] {
  return d3.groups(rows, (r) => monthKey(r.t)).map(([key, days]) => {
    const start = Date.parse(`${key}-01T00:00:00Z`), end = d3.utcMonth.offset(new Date(start), 1).getTime();
    const top = days[d3.maxIndex(days, (d) => d.price)];
    return { key, t: (start + end) / 2, end, ...means(days), high: { value: top.price, t: top.t } };
  });
}

/** The crisis, around the dearest day: it starts with the unbroken run of months whose mean is above the median daily price
 *  and ends with the last month before RUN months in a row inside the normal range. Null end: the data ends first. */
export function crisisMonths(months: Month[], median: number, low: number, high: number, peakKey: string) {
  const peak = months.findIndex((m) => m.key === peakKey);
  let first = peak;
  while (first > 0 && months[first - 1].price > median) first--;
  const inside = (m: Month) => m.price >= low && m.price <= high;
  let back = peak + 1;
  while (back + RUN <= months.length && !months.slice(back, back + RUN).every(inside)) back++;
  return { first: months[first], last: months[back + RUN <= months.length ? back - 1 : months.length - 1] };
}

export interface Figures extends Record<Field, number> { days: number; highest: number; dear: number } // dear: days above normal
export function figures(days: Row[], high: number): Figures {
  return { ...means(days), days: days.length, highest: d3.max(days, (d) => d.price)!, dear: days.filter((d) => d.price > high).length };
}

export interface Column { year: number; months: number[]; values: Figures } // months: 1–12

export interface Analysis {
  rows: Row[];
  months: Month[];
  low: number;
  high: number;
  crisis: { first: Month; last: Month; months: number; values: Figures };
  compareMonths: number[]; // the calendar months of the first year that lie before the crisis
  years: number[];         // first, peak and last year
}

export function analyse(rows: Row[]): Analysis {
  const months = monthly(rows), p = rows.map((r) => r.price);
  const low = d3.quantile(p, NORMAL[0])!, high = d3.quantile(p, NORMAL[1])!;
  const peak = rows[d3.maxIndex(rows, (d) => d.price)];
  const { first, last } = crisisMonths(months, d3.median(p)!, low, high, monthKey(peak.t));
  const inCrisis = rows.filter((r) => monthKey(r.t) >= first.key && monthKey(r.t) <= last.key);
  const year = (t: number) => new Date(t).getUTCFullYear();
  const before = months.filter((m) => year(m.t) === year(rows[0].t) && m.key < first.key).map((m) => Number(m.key.slice(5)));
  return {
    rows, months, low, high,
    crisis: { first, last, months: months.indexOf(last) - months.indexOf(first) + 1, values: figures(inCrisis, high) },
    compareMonths: before.length ? before : d3.range(1, 13),
    years: [...new Set([year(rows[0].t), year(peak.t), year(rows[rows.length - 1].t)])],
  };
}

/** Before, during and after on the same calendar months; for one chosen month, that month in the same years. */
export function compare(a: Analysis, chosen: string | null): Column[] {
  const months = chosen ? [Number(chosen.slice(5))] : a.compareMonths;
  const years = chosen ? [...new Set([a.years[0], Number(chosen.slice(0, 4)), a.years[a.years.length - 1]])].sort() : a.years;
  return years.map((year) => {
    const days = a.rows.filter((r) => { const d = new Date(r.t); return d.getUTCFullYear() === year && months.includes(d.getUTCMonth() + 1); });
    return { year, months, values: figures(days, a.high) };
  });
}
