// Q5 model: everything the page draws or prints, as pure functions of the rows. No DOM, no pixels, no colours.
import * as d3 from "d3";

/** A low day is one whose wind + solar, as a share of grid load, is at or below this quantile of all loaded days. */
export const LOW_QUANTILE = 0.1;
/** The table lists this many of each year's highest-priced episodes. */
export const PER_YEAR = 2;

const DAY_MS = 86_400_000;
const WIND_SOLAR = ["gen_Wind offshore", "gen_Wind onshore", "gen_Photovoltaics"] as const;
const CONVENTIONAL = ["gen_Nuclear", "gen_Lignite", "gen_Hard coal", "gen_Fossil gas", "gen_Other conventional"] as const;

/** One day of the file, with only the columns Q5 reads. MWh per day, €/MWh. */
export interface Row { date: string; windSolar: number; load: number; conventional: number; netExport: number | null; price: number }

/** One day with every per-day derivation. Energy in GWh per day. */
export interface Day {
  id: string;                  // ISO date
  time: number;                // UTC milliseconds
  year: number;
  share: number;               // wind + solar ÷ grid load, 0 to 1
  price: number;               // €/MWh
  conventional: number;
  netImports: number | null;   // − net export; null where the flow is missing
  together: number | null;     // conventional + net imports
}

const num = (v: string | undefined) => (v === undefined || v === "" ? null : Number(v));
const need = (r: d3.DSVRowString, column: string) => {
  const v = num(r[column]);
  if (v === null || !Number.isFinite(v)) throw new Error(`q5: no number in ${column} on ${r.date}`);
  return v;
};

export const parseRows = (csv: string): Row[] =>
  d3.csvParse(csv).map((r) => ({
    date: r.date!,
    windSolar: d3.sum(WIND_SOLAR, (c) => need(r, c)),
    load: need(r, "load_grid load"),
    conventional: d3.sum(CONVENTIONAL, (c) => need(r, c)),
    netExport: num(r["flow_Net export"]),
    price: need(r, "price_Germany/Luxembourg"),
  }));

export const buildDays = (rows: Row[]): Day[] =>
  d3.sort(rows.map((r) => {
    const time = Date.parse(`${r.date}T00:00:00Z`), d = new Date(time);
    const conventional = r.conventional / 1000;
    const netImports = r.netExport === null ? null : 0 - r.netExport / 1000; // 0 − x, so a balanced day is 0, not −0
    return {
      id: r.date, time, year: d.getUTCFullYear(),
      share: r.windSolar / r.load, price: r.price, conventional, netImports,
      together: netImports === null ? null : conventional + netImports,
    };
  }), (d) => d.time);

/** The share that marks a low day: the lowest tenth of all loaded days. */
export const lowCut = (days: Day[], q = LOW_QUANTILE): number => d3.quantile(days, q, (d) => d.share) ?? 0;

export const lowDays = (days: Day[], cut = lowCut(days)): Day[] => days.filter((d) => d.share <= cut);

export interface Average {
  id: string;
  from: number; to: number;   // the period it covers, UTC ms, end exclusive
  value: number;
  days: number;               // low days in the period
}

const averages = (groups: { id: string; from: number; to: number; items: Day[] }[], value: (d: Day) => number | null): Average[] =>
  groups.flatMap(({ id, from, to, items }) => {
    const v = d3.mean(items, (d) => value(d) ?? undefined);
    return v === undefined ? [] : [{ id, from, to, value: v, days: items.length }];
  });

export type Supply = "conventional" | "netImports" | "together";

/** A measure averaged over the low days of each year; days without the value are left out. */
export const yearAverage = (low: Day[], key: Supply | "price"): Average[] =>
  averages(
    d3.groups(low, (d) => d.year).map(([year, items]) => ({ id: String(year), from: Date.UTC(year, 0, 1), to: Date.UTC(year + 1, 0, 1), items })),
    (d) => d[key],
  );

export interface Episode {
  id: string;                  // its first day
  ids: string[];               // every day in it
  first: number; last: number; // UTC ms
  days: number;
  peak: number;                // highest daily price
  year: number;                // the year of that highest-priced day
  conventional: number;        // average per day
  netImports: number | null;   // average per day with a flow value
}

/** Runs of consecutive low days. A single day that is not low ends a run. */
export function episodes(low: Day[]): Episode[] {
  const runs: Day[][] = [];
  for (const d of low) {
    const run = runs.at(-1);
    if (run && d.time - run.at(-1)!.time === DAY_MS) run.push(d);
    else runs.push([d]);
  }
  return runs.map((run) => {
    const top = run[d3.maxIndex(run, (d) => d.price)];
    return {
      id: run[0].id, ids: run.map((d) => d.id), first: run[0].time, last: run.at(-1)!.time, days: run.length,
      peak: top.price, year: top.year,
      conventional: d3.mean(run, (d) => d.conventional)!,
      netImports: d3.mean(run, (d) => d.netImports ?? undefined) ?? null,
    };
  });
}

/** The highest-priced episodes of each year, all of them ordered by that price; ties go to the earlier one. */
export function topEpisodes(all: Episode[], perYear = PER_YEAR): Episode[] {
  const byPrice = (a: Episode, b: Episode) => b.peak - a.peak || a.first - b.first;
  return d3.groups(all, (e) => e.year).flatMap(([, list]) => list.slice().sort(byPrice).slice(0, perYear)).sort(byPrice);
}

/** The highest-priced low day; the earliest of a tie. */
export const highest = (low: Day[]): Day | undefined => (low.length ? low[d3.maxIndex(low, (d) => d.price)] : undefined);

/** From zero, or lower when a price is negative. */
export const priceDomain = (low: Day[]): [number, number] => [Math.min(0, d3.min(low, (d) => d.price) ?? 0), d3.max(low, (d) => d.price) || 1];

/** One domain for the three supply panels: zero and every value of each. */
export function supplyDomain(low: Day[]): [number, number] {
  const all = low.flatMap((d) => [d.conventional, d.netImports, d.together]).filter((v) => v !== null);
  return [Math.min(0, d3.min(all) ?? 0), d3.max(all) || 1];
}

// ---- Formats of docs/shared-encoding.md ----

const day = d3.utcFormat("%-d %b %Y");
export const dayText = (t: number) => day(new Date(t));

/** `19 Aug 2022`, `8–17 Dec 2022`, `29 Nov – 1 Dec 2022`, `30 Dec 2021 – 2 Jan 2022`. */
export function rangeText(first: number, last: number): string {
  if (first === last) return dayText(first);
  const a = new Date(first), b = new Date(last);
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return `${dayText(first)} – ${dayText(last)}`;
  if (a.getUTCMonth() !== b.getUTCMonth()) return `${d3.utcFormat("%-d %b")(a)} – ${dayText(last)}`;
  return `${a.getUTCDate()}–${dayText(last)}`;
}

const whole = d3.format(",.0f"), tenth = d3.format(".1f"); // d3 writes the minus sign as −
/** A whole number, or `–` where there is none. */
export const wholeText = (v: number | null) => (v === null ? "–" : whole(v));
export const euroText = (v: number) => (Math.round(v) < 0 ? `−€${whole(-v)}` : `€${whole(Math.abs(v))}`);
export const percentText = (share: number) => tenth(share * 100);
