// Q2: the computations only. Rows in, plain data out; no DOM, pixels or colours. Definitions: docs/encoding/q2.md.
import * as d3 from "d3";

export const BAND: [number, number] = [0.1, 0.9]; // percentiles of all loaded daily prices that count as normal
export const BEFORE_AT = 0.5;                     // a month at or below this percentile is still before the crisis
export const RUN = 3;                             // months in a row, for "back to normal" and for a before window
export const MAX_WINDOW = 12;                     // months

export interface Row { t: number; price: number; coal: number; gas: number } // t: UTC ms; price €/MWh; coal, gas GWh per day
export interface Month { key: string; start: number; mid: number; end: number; full: boolean; price: number; coal: number; gas: number }
export interface Span { first: string; last: string; t0: number; t1: number; coal: number; gas: number } // t1 is the end, exclusive
export interface Level { value: number; t: number }

const num = (s: string | undefined) => (s === undefined || s === "" ? NaN : Number(s));
export function parseRows(text: string): Row[] {
  const rows = d3.csvParse(text).map((r) => ({
    t: Date.parse(`${r.date}T00:00:00Z`),
    price: num(r["price_Germany/Luxembourg"]),
    coal: (num(r["gen_Lignite"]) + num(r["gen_Hard coal"])) / 1000,
    gas: num(r["gen_Fossil gas"]) / 1000,
  }));
  return d3.sort(rows, (r) => r.t);
}

export const monthKey = (t: number) => new Date(t).toISOString().slice(0, 7);
const index = (key: string) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1;
export const monthsBetween = (a: string, b: string) => index(b) - index(a);
const keyOf = (i: number) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;

export function monthly(rows: Row[]): Month[] {
  return d3.groups(rows, (r) => monthKey(r.t)).map(([key, days]) => {
    const start = Date.parse(`${key}-01T00:00:00Z`), end = d3.utcMonth.offset(new Date(start), 1).getTime();
    return {
      key, start, end, mid: (start + end) / 2, full: days.length === Math.round((end - start) / 864e5),
      price: d3.mean(days, (d) => d.price)!, coal: d3.mean(days, (d) => d.coal)!, gas: d3.mean(days, (d) => d.gas)!,
    };
  });
}

export function percentiles(rows: Row[]) {
  const p = rows.map((r) => r.price);
  return { low: d3.quantile(p, BAND[0])!, median: d3.quantile(p, BEFORE_AT)!, high: d3.quantile(p, BAND[1])! };
}

export const peakDay = (rows: Row[]): Level => {
  const r = rows[d3.maxIndex(rows, (d) => d.price)];
  return { value: r.price, t: r.t };
};
export const peakMonth = (months: Month[]): Level => {
  const m = months[d3.maxIndex(months, (d) => d.price)];
  return { value: m.price, t: m.mid };
};

/** The first month after the peak month that starts RUN consecutive months whose mean is inside the area. */
export function recovery(months: Month[], low: number, high: number, peakKey: string, length = RUN): Month | null {
  const inside = (m: Month) => m.price >= low && m.price <= high;
  for (let i = 0; i + length <= months.length; i++) {
    const run = months.slice(i, i + length);
    if (run[0].key > peakKey && run.every(inside) && monthsBetween(run[0].key, run[length - 1].key) === length - 1) return run[0];
  }
  return null;
}

/** Walking back from the month before the peak month: the first run of RUN or more months at or below `median`. */
export function beforeWindow(months: Month[], median: number, peakKey: string): Month[] | null {
  let run: Month[] = []; // latest month first
  for (const m of months.filter((m) => m.key < peakKey).reverse()) {
    const follows = !run.length || monthsBetween(m.key, run[run.length - 1].key) === 1;
    if (m.price <= median && follows) run.push(m);
    else {
      if (run.length >= RUN) break;
      run = m.price <= median ? [m] : [];
    }
  }
  return run.length >= RUN ? run.slice(0, MAX_WINDOW).reverse() : null;
}

/** The same calendar months, moved by whole years into the year of the peak. Null when that overlaps or is not fully loaded. */
export function thenWindow(before: Month[], months: Month[], peakKey: string): Month[] | null {
  const shift = Number(peakKey.slice(0, 4)) - Number(before[before.length - 1].key.slice(0, 4));
  const byKey = new Map(months.map((m) => [m.key, m]));
  const moved = before.map((m) => byKey.get(keyOf(index(m.key) + 12 * shift)));
  if (moved.some((m) => !m || !m.full) || moved[0]!.key <= before[before.length - 1].key) return null;
  return moved as Month[];
}

/** Mean of the daily values over a window (not of its monthly means). */
export function spanMeans(rows: Row[], window: Month[]): Span {
  const t0 = window[0].start, t1 = window[window.length - 1].end;
  const days = rows.filter((r) => r.t >= t0 && r.t < t1);
  return { first: window[0].key, last: window[window.length - 1].key, t0, t1, coal: d3.mean(days, (d) => d.coal)!, gas: d3.mean(days, (d) => d.gas)! };
}

export interface Analysis {
  rows: Row[];
  months: Month[];
  low: number;
  median: number;
  high: number;
  peak: Level;
  peakMonth: Level;
  peakKey: string;                                   // the month of the highest daily price
  back: { month: Month; after: number } | null;      // after: months from the peak month
  windows: { before: Span; then: Span } | null;
}

export function analyse(rows: Row[]): Analysis {
  const months = monthly(rows), p = percentiles(rows), peak = peakDay(rows), peakKey = monthKey(peak.t);
  const month = recovery(months, p.low, p.high, peakKey);
  const before = beforeWindow(months, p.median, peakKey);
  const then = before && thenWindow(before, months, peakKey);
  return {
    rows, months, ...p, peak, peakKey, peakMonth: peakMonth(months),
    back: month && { month, after: monthsBetween(peakKey, month.key) },
    windows: before && then ? { before: spanMeans(rows, before), then: spanMeans(rows, then) } : null,
  };
}

/** The price axis holds zero, the whole area and every shown price. */
export function priceDomain(a: Analysis, shown: { day: boolean; month: boolean }): [number, number] {
  const values = [0, a.low, a.high, ...(shown.day ? a.rows.map((r) => r.price) : []), ...(shown.month ? a.months.map((m) => m.price) : [])];
  return d3.extent(values) as [number, number];
}

/** The generation axis starts at zero and reaches the highest shown value. */
export function genDomain(a: Analysis, fuels: ("coal" | "gas")[], shown: { month: boolean; window: boolean }): [number, number] {
  const spans = a.windows && shown.window ? [a.windows.before, a.windows.then] : [];
  const values = fuels.flatMap((f) => [...(shown.month ? a.months.map((m) => m[f]) : []), ...spans.map((s) => s[f])]);
  return [0, d3.max(values) ?? 1];
}
