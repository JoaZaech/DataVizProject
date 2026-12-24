// The chosen months and what went with their trade. Pure.
// Months are ids like "2023-04". Energy: TWh per period or month, GWh per day. Price: EUR/MWh.
import * as d3 from "d3";
import { partnersOf, type Partner, type Row } from "./q4.ts";

export const SOURCES = ["renewables", "coal", "gas", "nuclear", "other"] as const;
export type Source = (typeof SOURCES)[number];
export interface Factor extends Record<Source, number> { date: string; windSolar: number; demand: number; priceDE: number | null; priceNb: number | null }
export interface Day extends Factor { net: number | null }
export type Range = [string, string];

const TWH = 1e6, GWH = 1e3; // MWh
const num = (v: string | undefined) => (v === undefined || v === "" ? null : Number(v));

/** Renewables include pumped storage (domain D1); "other" is other conventional. */
const GROUPS: Record<Source, string[]> = {
  renewables: ["Biomass", "Hydropower", "Wind offshore", "Wind onshore", "Photovoltaics", "Other renewable", "Hydro pumped storage"],
  coal: ["Lignite", "Hard coal"],
  gas: ["Fossil gas"],
  nuclear: ["Nuclear"],
  other: ["Other conventional"],
};

export function parseDays(text: string): Day[] {
  return d3.csvParse(text).map((r) => {
    const sum = (names: string[]) => d3.sum(names, (n) => Number(r[`gen_${n}`] || 0));
    return {
      date: r.date!, net: num(r["flow_Net export"]),
      renewables: sum(GROUPS.renewables), coal: sum(GROUPS.coal), gas: sum(GROUPS.gas), nuclear: sum(GROUPS.nuclear), other: sum(GROUPS.other),
      windSolar: sum(["Wind offshore", "Wind onshore", "Photovoltaics"]),
      demand: Number(r["load_grid load"] || 0),
      priceDE: num(r["price_Germany/Luxembourg"]), priceNb: num(r["price_∅ DE/LU neighbours"]),
    };
  });
}

export const within = <T extends { date: string }>(rows: T[], [from, to]: Range) => rows.filter((r) => r.date.slice(0, 7) >= from && r.date.slice(0, 7) <= to);

export interface Amounts extends Record<Source, number> { generation: number; demand: number; priceDE: number | null; priceNb: number | null }

function amounts(days: Day[], unit: number): Amounts {
  const total = (key: Source | "demand") => d3.sum(days, (d) => d[key]) / unit;
  const [renewables, coal, gas, nuclear, other] = SOURCES.map(total);
  return {
    renewables, coal, gas, nuclear, other, generation: renewables + coal + gas + nuclear + other, demand: total("demand"),
    priceDE: d3.mean(days, (d) => d.priceDE ?? undefined) ?? null,
    priceNb: d3.mean(days, (d) => d.priceNb ?? undefined) ?? null,
  };
}

export interface Figures extends Amounts { net: number | null; days: number; importDays: number }

export function figures(days: Day[], range: Range): Figures {
  const own = within(days, range), known = own.filter((d) => d.net !== null);
  return {
    ...amounts(own, TWH),
    net: known.length ? d3.sum(known, (d) => d.net!) / TWH : null,
    days: known.length, importDays: known.filter((d) => d.net! < 0).length,
  };
}

export interface Step extends Amounts { id: string; date: Date }
export interface Course { daily: boolean; steps: Step[] }

/** Up to three months are shown day by day (GWh), longer periods month by month (TWh). */
export function course(days: Day[], range: Range): Course {
  const own = within(days, range), daily = monthsIn(range) <= 3;
  const groups = d3.groups(own, (d) => (daily ? d.date : d.date.slice(0, 7)));
  return { daily, steps: groups.map(([id, list]) => ({ id, date: new Date(daily ? id : `${id}-01`), ...amounts(list, daily ? GWH : TWH) })) };
}

export interface Band { label: string; min: number; max: number } // min <= value < max
export interface BandResult { label: string; days: number; importShare: number | null; net: number | null } // net: mean GWh per day
export type Factors = "gap" | "windSolar" | "demand";

const value: Record<Factors, (d: Day) => number | null> = {
  gap: (d) => (d.priceDE === null || d.priceNb === null ? null : d.priceDE - d.priceNb),
  windSolar: (d) => d.windSolar / GWH,
  demand: (d) => d.demand / GWH,
};

/** Price gap in fixed steps; output and demand in quarters of all loaded days, so bands stay put when the period moves. */
export function bands(days: Day[]): Record<Factors, Band[]> {
  const quarters = (key: Factors): Band[] => {
    const all = days.map((d) => value[key](d)!).sort(d3.ascending);
    const [a, b, c] = [0.25, 0.5, 0.75].map((p) => Math.round(d3.quantileSorted(all, p)! / 50) * 50);
    const n = (v: number) => v.toLocaleString("en-US");
    return [
      { label: `under ${n(a)}`, min: -Infinity, max: a },
      { label: `${n(a)} to ${n(b)}`, min: a, max: b },
      { label: `${n(b)} to ${n(c)}`, min: b, max: c },
      { label: `${n(c)} or more`, min: c, max: Infinity },
    ];
  };
  return {
    gap: [
      { label: "over €10 cheaper", min: -Infinity, max: -10 },
      { label: "€2–10 cheaper", min: -10, max: -2 },
      { label: "within €2", min: -2, max: 2 },
      { label: "€2–10 dearer", min: 2, max: 10 },
      { label: "over €10 dearer", min: 10, max: Infinity },
    ],
    windSolar: quarters("windSolar"),
    demand: quarters("demand"),
  };
}

export function byBand(days: Day[], range: Range, key: Factors, list: Band[]): BandResult[] {
  const own = within(days, range).filter((d) => d.net !== null && value[key](d) !== null);
  return list.map(({ label, min, max }) => {
    const in_ = own.filter((d) => value[key](d)! >= min && value[key](d)! < max);
    return {
      label, days: in_.length,
      importShare: in_.length ? in_.filter((d) => d.net! < 0).length / in_.length : null,
      net: in_.length ? d3.mean(in_, (d) => d.net!)! / GWH : null,
    };
  });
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
