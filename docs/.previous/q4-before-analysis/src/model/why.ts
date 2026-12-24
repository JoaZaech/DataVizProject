// "What changed": one period's trade next to generation, demand and price, and the period it is compared with.
// Pure. Energy in TWh, price in EUR/MWh; months are ids like "2023-04".
import * as d3 from "d3";
import { monthly, partnersOf, type Month, type Partner, type Row } from "./q4.ts";

export interface Factor { date: string; renewables: number; coal: number; gas: number; nuclear: number; other: number; demand: number; priceDE: number | null; priceNb: number | null }
export type Source = "renewables" | "coal" | "gas" | "nuclear" | "other";
export interface Figures {
  net: number | null; imports: number; exports: number; demand: number; generation: number;
  renewables: number; coal: number; gas: number; nuclear: number; other: number;
  priceDE: number | null; priceNb: number | null; gap: number | null;
}
export interface Summary extends Figures { partners: Partner[] }
export type MonthFigures = Month & Figures;
export type Range = [string, string];

const TWH = 1e6; // MWh
const num = (v: string | undefined) => (v === undefined || v === "" ? null : Number(v));

/** Renewables include pumped storage (domain D1); "other" is other conventional. */
const GROUPS: Record<Source, string[]> = {
  renewables: ["Biomass", "Hydropower", "Wind offshore", "Wind onshore", "Photovoltaics", "Other renewable", "Hydro pumped storage"],
  coal: ["Lignite", "Hard coal"],
  gas: ["Fossil gas"],
  nuclear: ["Nuclear"],
  other: ["Other conventional"],
};

export function parseFactors(text: string): Factor[] {
  return d3.csvParse(text).map((r) => {
    const sum = (names: string[]) => d3.sum(names, (n) => Number(r[`gen_${n}`] || 0));
    return {
      date: r.date!,
      renewables: sum(GROUPS.renewables), coal: sum(GROUPS.coal), gas: sum(GROUPS.gas), nuclear: sum(GROUPS.nuclear), other: sum(GROUPS.other),
      demand: Number(r["load_grid load"] || 0),
      priceDE: num(r["price_Germany/Luxembourg"]), priceNb: num(r["price_∅ DE/LU neighbours"]),
    };
  });
}

const within = <T extends { date: string }>(rows: T[], [from, to]: Range) => rows.filter((r) => r.date.slice(0, 7) >= from && r.date.slice(0, 7) <= to);

function energies(days: Factor[]) {
  const total = (key: Source | "demand") => d3.sum(days, (d) => d[key]) / TWH;
  const [renewables, coal, gas, nuclear, other] = (["renewables", "coal", "gas", "nuclear", "other"] as const).map(total);
  const priceDE = d3.mean(days, (d) => d.priceDE ?? undefined) ?? null;
  const priceNb = d3.mean(days, (d) => d.priceNb ?? undefined) ?? null;
  return {
    renewables, coal, gas, nuclear, other, demand: total("demand"), generation: renewables + coal + gas + nuclear + other,
    priceDE, priceNb, gap: priceDE === null || priceNb === null ? null : priceDE - priceNb,
  };
}

export function summary(rows: Row[], factors: Factor[], range: Range): Summary {
  const days = within(rows, range);
  const partners = partnersOf(days);
  return {
    ...energies(within(factors, range)), partners,
    net: days.some((r) => r.net !== null) ? d3.sum(days, (r) => r.net ?? 0) / TWH : null,
    imports: d3.sum(partners, (p) => p.imports), exports: d3.sum(partners, (p) => p.exports),
  };
}

export function byMonth(rows: Row[], factors: Factor[]): MonthFigures[] {
  const groups = d3.group(factors, (f) => f.date.slice(0, 7));
  return monthly(rows).map((m) => ({ ...m, ...energies(groups.get(m.id) ?? []) }));
}

export const shiftYears = (id: string, years: number) => `${Number(id.slice(0, 4)) + years}${id.slice(4)}`;
export const monthsIn = ([from, to]: Range) =>
  (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5)) - Number(from.slice(5)) + 1;

/** Years the period can be moved by to get the same months: inside the data and not overlapping itself. */
export function shifts(range: Range, [first, last]: Range): number[] {
  const least = Math.ceil(monthsIn(range) / 12);
  return d3.range(-20, 21).filter((k) => Math.abs(k) >= least && shiftYears(range[0], k) >= first && shiftYears(range[1], k) <= last);
}

/** The nearest earlier period, else the nearest later one, else none. */
export const usualShift = (all: number[]): number | null => all.filter((k) => k < 0).at(-1) ?? all[0] ?? null;

/** Where the balance turned: from the first net-import month of the first net-import year to that December. */
export function switchPeriod(months: Month[]): Range {
  const years = d3.rollups(months, (m) => d3.sum(m, (d) => d.net ?? 0), (d) => d.year);
  const year = years.find(([, net]) => net < 0)?.[0];
  const start = months.find((m) => m.year === year && (m.net ?? 0) < 0);
  return start ? [start.id, `${year}-12`] : [months[0].id, months[months.length - 1].id];
}

const short = (id: string) => d3.utcFormat("%b")(new Date(`${id}-01`));

/** `2023`, `2021–2025`, `Apr 2023`, `Apr–Dec 2023`, `Apr 2022 – Mar 2023`. */
export function periodName([from, to]: Range): string {
  const a = from.slice(0, 4), b = to.slice(0, 4);
  if (from.endsWith("-01") && to.endsWith("-12")) return a === b ? a : `${a}–${b}`;
  if (from === to) return `${short(from)} ${a}`;
  return a === b ? `${short(from)}–${short(to)} ${a}` : `${short(from)} ${a} – ${short(to)} ${b}`;
}
