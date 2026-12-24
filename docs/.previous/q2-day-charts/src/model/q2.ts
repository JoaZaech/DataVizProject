// Q2: the computations only. Rows in, plain data out; no DOM, pixels or colours. Definitions: docs/encoding/q2.md.
import * as d3 from "d3";

export const BAND: [number, number] = [0.1, 0.9]; // percentiles of all loaded daily prices that count as normal

// residual: demand not covered by wind and solar, the factor the price follows from day to day (docs/encoding/q2.md)
export interface Row { t: number; price: number; demand: number; windsolar: number; residual: number } // t: UTC ms; price €/MWh; rest GWh per day
export interface Level { value: number; t: number }
export interface Month { key: string; mid: number; price: number; high: Level } // high: the month's dearest day

const num = (s: string | undefined) => (s === undefined || s === "" ? NaN : Number(s));
export function parseRows(text: string): Row[] {
  const rows = d3.csvParse(text).map((r) => {
    // a missing value stays missing: d3.sum alone would read it as zero
    const of = (...columns: string[]) => (columns.some((c) => Number.isNaN(num(r[c]))) ? NaN : d3.sum(columns, (c) => num(r[c])) / 1000);
    return {
      t: Date.parse(`${r.date}T00:00:00Z`),
      price: num(r["price_Germany/Luxembourg"]),
      demand: of("load_grid load"),
      windsolar: of("gen_Wind onshore", "gen_Wind offshore", "gen_Photovoltaics"),
      residual: of("load_Residual load"),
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

export interface Analysis { rows: Row[]; months: Month[]; low: number; high: number }

export function analyse(rows: Row[]): Analysis {
  const p = rows.map((r) => r.price);
  return { rows, months: monthly(rows), low: d3.quantile(p, BAND[0])!, high: d3.quantile(p, BAND[1])! };
}

/** The price axis of the course holds zero, the whole area and every shown price. */
export function priceDomain(a: Analysis, shown: { month: boolean; high: boolean }): [number, number] {
  const values = [0, a.low, a.high, ...a.months.flatMap((m) => [...(shown.month ? [m.price] : []), ...(shown.high ? [m.high.value] : [])])];
  return d3.extent(values) as [number, number];
}
