// The chosen months and what went with their trade. Pure.
// Months are ids like "2023-04".
import * as d3 from "d3";
import { partnersOf, type Partner, type Row } from "./q4.ts";

const GWH = 1e3; // MWh
const num = (v: string | undefined) => (v === undefined || v === "" ? null : Number(v));

export type Range = [string, string];
/** Energy in GWh a day, price in EUR/MWh. `net` is positive for export. */
export interface Values {
  net: number | null; demand: number; wind: number; solar: number;
  nuclear: number; coal: number; gas: number; water: number; other: number;
  priceDE: number | null; priceNb: number | null; gap: number | null;
}
export type Key = keyof Values;
export interface Day extends Values { date: string }
const KEYS: Key[] = ["net", "demand", "wind", "solar", "nuclear", "coal", "gas", "water", "other", "priceDE", "priceNb", "gap"];

export function parseDays(text: string): Day[] {
  return d3.csvParse(text).map((r) => {
    const sum = (...names: string[]) => d3.sum(names, (n) => Number(r[`gen_${n}`] || 0)) / GWH;
    const demand = Number(r["load_grid load"] || 0) / GWH;
    const wind = sum("Wind offshore", "Wind onshore"), solar = sum("Photovoltaics");
    const net = num(r["flow_Net export"]);
    const priceDE = num(r["price_Germany/Luxembourg"]), priceNb = num(r["price_∅ DE/LU neighbours"]);
    const nuclear = sum("Nuclear"), coal = sum("Lignite", "Hard coal"), gas = sum("Fossil gas"), other = sum("Other conventional");
    const water = sum("Hydropower", "Biomass", "Other renewable", "Hydro pumped storage");
    return {
      date: r.date!, net: net === null ? null : net / GWH, demand, wind, solar,
      nuclear, coal, gas, water, other,
      priceDE, priceNb, gap: priceDE === null || priceNb === null ? null : priceDE - priceNb,
    };
  });
}

export const within = <T extends { date: string }>(rows: T[], [from, to]: Range) => rows.filter((r) => r.date.slice(0, 7) >= from && r.date.slice(0, 7) <= to);

const calendarMonth = (d: { date: string }) => d.date.slice(5, 7);
const meansOf = (days: Values[]): Values =>
  Object.fromEntries(KEYS.map((k) => [k, d3.mean(days, (d) => d[k] ?? undefined) ?? null])) as unknown as Values;

/** What is usual for a calendar month: the average day of that month over every year loaded. */
export const usualByMonth = (days: Day[]) => new Map(d3.rollups(days, meansOf, calendarMonth));

export type Grain = "Day" | "Week" | "Month";
export interface Step extends Values { date: Date }

/** The period step by step: days up to three months, weeks up to six, months beyond. */
export function detail(days: Day[], range: Range): { grain: Grain; steps: Step[] } {
  const length = monthsIn(range), grain: Grain = length <= 3 ? "Day" : length <= 6 ? "Week" : "Month";
  const start = { Day: d3.utcDay, Week: d3.utcMonday, Month: d3.utcMonth }[grain];
  const groups = d3.groups(within(days, range), (d) => +start.floor(new Date(d.date)));
  return { grain, steps: groups.map(([at, list]) => ({ date: new Date(at), ...meansOf(list) })) };
}

/** What German plants supply. */
export const SUPPLY = ["wind", "solar", "water", "nuclear", "coal", "gas", "other"] as const;
export type Source = (typeof SUPPLY)[number];
/** Everything made in Germany. */
export const made = (v: Values) => d3.sum(SUPPLY, (k) => v[k]);

/** The years Germany exported: what the chosen months are held against. */
export const BEFORE = ["2021", "2022"];
export interface Change {
  months: string[]; // the months compared
  importing: boolean; // they are the chosen months that imported; false: none did, so all chosen months
  now: Values;
  before: Values; // the same calendar months in the export years
}

/**
 * The average day of the chosen months that imported, against the same calendar months of the export years.
 * Exporting and importing months would cancel in one average, and summer must not be set against winter.
 */
export function change(days: Day[], range: Range, base = usualByMonth(days.filter((d) => BEFORE.includes(d.date.slice(0, 4))))): Change {
  const own = within(days, range), month = (d: Day) => d.date.slice(0, 7);
  const byMonth = d3.rollups(own, (l) => d3.sum(l, (d) => d.net ?? 0), month);
  const imported = byMonth.filter(([, net]) => net < 0).map(([m]) => m);
  const months = imported.length ? imported : byMonth.map(([m]) => m);
  const picked = own.filter((d) => months.includes(month(d)));
  return { months, importing: imported.length > 0, now: meansOf(picked), before: meansOf(picked.map((d) => base.get(calendarMonth(d))!)) };
}

/** `Apr–Oct 2023, Mar 2024`; many separate runs are counted instead. */
export function monthsName(months: string[]): string {
  const at = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5));
  const runs: Range[] = [];
  for (const m of months) {
    const last = runs[runs.length - 1];
    if (last && at(m) === at(last[1]) + 1) last[1] = m;
    else runs.push([m, m]);
  }
  return runs.length > 2 ? `${months.length} importing months` : runs.map(periodName).join(", ");
}

export const monthsIn = ([from, to]: Range) =>
  (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5)) - Number(from.slice(5)) + 1;

/** Move or stretch a window over `months`, staying inside them and at least one month long. */
export function shifted(months: string[], [from, to]: Range, how: "move" | "start" | "end", by: number): Range {
  let a = months.indexOf(from), b = months.indexOf(to);
  if (how === "move") {
    const k = Math.max(-a, Math.min(months.length - 1 - b, by));
    a += k; b += k;
  } else if (how === "start") a = Math.max(0, Math.min(b, a + by));
  else b = Math.max(a, Math.min(months.length - 1, b + by));
  return [months[a], months[b]];
}

/** The lists' ranges over every window of this length, so bars compare while the window moves. */
export function windowPartners(rows: Row[], months: string[], length: number): Partner[] {
  const sums = months.map((m) => partnersOf(rows.filter((r) => r.date.startsWith(m))));
  return d3.range(0, months.length - length + 1).flatMap((start) => {
    const own = sums.slice(start, start + length).flat();
    return d3.rollups(own, (l): Partner => {
      const imports = d3.sum(l, (p) => p.imports), exports = d3.sum(l, (p) => p.exports);
      return { name: l[0].name, imports, exports, net: exports - imports };
    }, (p) => p.name).map(([, p]) => p);
  });
}

const short = (id: string) => d3.utcFormat("%b")(new Date(`${id}-01`));

/** `2023`, `2021–2025`, `Apr 2023`, `Apr–Dec 2023`, `Apr 2022 – Mar 2023`. */
export function periodName([from, to]: Range): string {
  const a = from.slice(0, 4), b = to.slice(0, 4);
  if (from.endsWith("-01") && to.endsWith("-12")) return a === b ? a : `${a}–${b}`;
  if (from === to) return `${short(from)} ${a}`;
  return a === b ? `${short(from)}–${short(to)} ${a}` : `${short(from)} ${a} – ${short(to)} ${b}`;
}
