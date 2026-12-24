// The headline figure of each page for the shared period: what the menu, the overview and the findings show.
import * as d3 from "d3";
import { BASE_YEAR, YEARS } from "./colors";
import type { Data } from "./data";
import { signed } from "./metrics/format";
import { bounds } from "./metrics/period";
import { changes } from "./metrics/q3";
import { isLow, type Day } from "./metrics/q5";
import { readDef } from "./views/LowDays";
import { signedLevel } from "./views/Nuclear";
import { euro } from "./views/Prices";

const RENEWABLE = ["wind", "solar", "otherRenewable"] as const;
const GENERATED = [...RENEWABLE, "nuclear", "coal", "gas", "otherConventional"] as const;
const text = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });

export function periodText(from: string, to: string) {
  if (from === to) return text(from, { day: "numeric", month: "short", year: "numeric" });
  if (from.slice(0, 4) === to.slice(0, 4) && from.endsWith("-01-01") && to.endsWith("-12-31")) return from.slice(0, 4);
  const m = (d: string) => text(d, { month: "short", year: "numeric" });
  return from.slice(0, 7) === to.slice(0, 7) ? m(from) : `${m(from)} – ${m(to)}`;
}

export interface Figure { label: string; value: string; delta?: string }

export function figures(data: Data, get: (key: string) => string | null) {
  // with everything selected, the figures are the latest year's, and say so
  const latest = YEARS[YEARS.length - 1];
  const { from, to } = bounds(get) ?? { from: `${latest}-01-01`, to: `${latest}-12-31` };
  const within = (a: string, b: string): Day[] => data.lulls.filter((d) => d.id >= a && d.id <= b);
  const now = within(from, to);
  // the same days of the base year; a period spanning two years, or in the base year, has no comparison
  const shift = (d: string) => `${BASE_YEAR}${d.slice(4)}`;
  const then = from.slice(0, 4) === to.slice(0, 4) && from.slice(0, 4) !== String(BASE_YEAR) ? within(shift(from), shift(to)) : null;

  const share = (days: Day[]) => (100 * d3.sum(days, (d) => d3.sum(RENEWABLE, (s) => d.gwh[s]))) / d3.sum(days, (d) => d3.sum(GENERATED, (s) => d.gwh[s]));
  const price = (days: Day[]) => d3.mean(days, (d) => d.price) ?? 0;
  const balance = (days: Day[]) => -d3.sum(days, (d) => d.gwh.imports ?? 0) / 1000;
  const def = readDef(get);
  const low = (days: Day[]) => days.filter((d) => isLow(d, def)).length;
  const plus = (v: number, digits: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(digits);
  const delta = (f: (days: Day[]) => number, say: (v: number) => string) => (then && then.length ? `${say(f(now) - f(then))} vs ${BASE_YEAR}` : undefined);
  const nuclear = changes(data.nuclear).netImports.change;

  return {
    from, to, period: periodText(from, to),
    renewables: { label: "Renewable share of generation", value: `${share(now).toFixed(1)} %`, delta: delta(share, (v) => `${plus(v, 1)} points`) },
    prices: { label: "Average day-ahead price", value: `${euro(price(now))}/MWh`, delta: delta(price, (v) => `${v > 0 ? "+" : "−"}€${Math.abs(v).toFixed(0)}`) },
    nuclear: { label: "Net imports, year after the nuclear exit vs year before", value: `${signedLevel(nuclear)} GWh/day`, delta: undefined },
    trade: { label: "Net balance (exports − imports)", value: `${signed(balance(now))} TWh`, delta: delta(balance, (v) => `${signed(v)} TWh`) },
    lulls: { label: "Low-wind, low-sun days", value: `${low(now)} ${low(now) === 1 ? "day" : "days"}`, delta: delta(low, (v) => `${plus(v, 0)} days`) },
  };
}
export type Figures = ReturnType<typeof figures>;
export type FigureId = "renewables" | "prices" | "nuclear" | "trade" | "lulls";
