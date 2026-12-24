// Q5 model: everything the page draws or prints, as pure functions of the rows. No DOM, no pixels, no colours.
import * as d3 from "d3";

const DAY_MS = 86_400_000;
/** A low day is compared with the days that are not low within this many days before and after it. */
export const AROUND = 45;
/** With fewer comparison days than this, a low day is left out of the comparison. */
export const MIN_COMPARE = 5;

const COLUMNS = {
  wind: ["gen_Wind onshore", "gen_Wind offshore"],
  solar: ["gen_Photovoltaics"],
  otherRenewable: ["gen_Biomass", "gen_Hydropower", "gen_Hydro pumped storage", "gen_Other renewable"],
  nuclear: ["gen_Nuclear"],
  coal: ["gen_Lignite", "gen_Hard coal"],
  gas: ["gen_Fossil gas"],
  otherConventional: ["gen_Other conventional"],
} as const;
export type Generated = keyof typeof COLUMNS;
export type Source = Generated | "imports";
export const GENERATED = Object.keys(COLUMNS) as Generated[];
export const SOURCES: Source[] = [...GENERATED, "imports"];
/** What a gap can be filled by: everything but the two that define it. */
export const FILLERS: Source[] = ["imports", "gas", "coal", "otherRenewable", "nuclear", "otherConventional"];

/** One day of the file. Energy in GWh, price in €/MWh, wind and sun in % of grid load. */
export interface Day {
  id: string; time: number; year: number;
  wind: number; sun: number;
  load: number; price: number;
  gwh: Record<Generated, number> & { imports: number | null }; // net imports; null where the flow is missing
}

export function parseDays(csv: string): Day[] {
  return d3.sort(d3.csvParse(csv).map((r) => {
    const need = (column: string) => {
      const text = r[column], v = Number(text);
      if (!text || !Number.isFinite(v)) throw new Error(`q5: no number in ${column} on ${r.date}`);
      return v;
    };
    const time = Date.parse(`${r.date}T00:00:00Z`), load = need("load_grid load") / 1000;
    const gwh = Object.fromEntries(GENERATED.map((s) => [s, d3.sum(COLUMNS[s], need) / 1000])) as Day["gwh"];
    const out = r["flow_Net export"];
    gwh.imports = out ? 0 - Number(out) / 1000 : null; // 0 − x, so a balanced day is 0, not −0
    return {
      id: r.date!, time, year: new Date(time).getUTCFullYear(),
      wind: (100 * gwh.wind) / load, sun: (100 * gwh.solar) / load,
      load, price: need("price_Germany/Luxembourg"), gwh,
    };
  }), (d) => d.time);
}

// ---- the reader's definition ----

export type Mode = "both" | "wind" | "sun";
/** Which days count as low: thresholds in % of grid load, and which of the two has to be under its own. */
export interface Def { mode: Mode; wind: number; sun: number }
export const START: Def = { mode: "both", wind: 12, sun: 5 };

export const isLow = (d: Day, { mode, wind, sun }: Def) =>
  (mode === "sun" || d.wind <= wind) && (mode === "wind" || d.sun <= sun);

// ---- what a threshold means ----

/** Days per whole percent of load: entry i counts the days above i % and at most i + 1 %, so a threshold cuts between entries. */
export function histogram(days: Day[], of: "wind" | "sun"): number[] {
  const counts = new Array<number>(Math.ceil(d3.max(days, (d) => d[of]) ?? 0)).fill(0);
  for (const d of days) counts[Math.max(0, Math.ceil(d[of]) - 1)]++;
  return counts;
}

/** The share of all days at or under a threshold, 0 to 100. */
export const shareUnder = (days: Day[], of: "wind" | "sun", at: number) => (100 * days.filter((d) => d[of] <= at).length) / (days.length || 1);

/** The middle day of winter (December to February) and of summer (June to August). */
export function typical(days: Day[], of: "wind" | "sun") {
  const middle = (months: number[]) => d3.median(days.filter((d) => months.includes(new Date(d.time).getUTCMonth())), (d) => d[of]) ?? 0;
  return { winter: middle([11, 0, 1]), summer: middle([5, 6, 7]) };
}

// ---- what moves together ----

export const LINKS = ["wind", "solar", "demand", "imports", "gas", "coal", "price"] as const;
export type Link = (typeof LINKS)[number];
/** Each day is compared with the days this far either side of it, which takes out the season and the price level. */
export const LINK_HALF = 15;

const read = (d: Day, k: Link) => (k === "demand" ? d.load : k === "price" ? d.price : d.gwh[k]);

/** Every day minus the mean of the days around it, per measure. */
export function deviations(days: Day[]): (Record<Link, number | null> & { year: number })[] {
  return days.map((d, i) => {
    const near = days.slice(Math.max(0, i - LINK_HALF), i + LINK_HALF + 1);
    const of = (k: Link) => {
      const v = read(d, k), mean = d3.mean(near, (n) => read(n, k) ?? undefined);
      return v === null || mean === undefined ? null : v - mean;
    };
    return { year: d.year, ...(Object.fromEntries(LINKS.map((k) => [k, of(k)])) as Record<Link, number | null>) };
  });
}

/** Pearson's r for every pair, over the days that have both values. */
export function correlations(dev: ReturnType<typeof deviations>, year?: number): number[][] {
  const mine = year === undefined ? dev : dev.filter((d) => d.year === year);
  return LINKS.map((a) => LINKS.map((b) => {
    const pairs = mine.filter((d) => d[a] !== null && d[b] !== null);
    const ma = d3.mean(pairs, (d) => d[a]!) ?? 0, mb = d3.mean(pairs, (d) => d[b]!) ?? 0;
    const top = d3.sum(pairs, (d) => (d[a]! - ma) * (d[b]! - mb));
    const under = Math.sqrt(d3.sum(pairs, (d) => (d[a]! - ma) ** 2) * d3.sum(pairs, (d) => (d[b]! - mb) ** 2));
    return under ? top / under : 0;
  }));
}

export const strength = (r: number) => (Math.abs(r) >= 0.6 ? "strong" : Math.abs(r) >= 0.4 ? "clear" : Math.abs(r) >= 0.2 ? "weak" : "no");

// ---- what filled the gap ----

export interface Levels { gwh: Record<Source, number | null>; load: number; price: number; n: number }

function mean(days: Day[]): Levels {
  return {
    gwh: Object.fromEntries(SOURCES.map((s) => [s, d3.mean(days, (d) => d.gwh[s] ?? undefined) ?? null])) as Levels["gwh"],
    load: d3.mean(days, (d) => d.load) ?? 0, price: d3.mean(days, (d) => d.price) ?? 0, n: days.length,
  };
}

/** For every day: the average of the days around it that are not low. null where there are too few. */
export function usual(days: Day[], def: Def): (Levels | null)[] {
  const plain = days.filter((d) => !isLow(d, def)), times = plain.map((d) => d.time);
  return days.map((d) => {
    const near = plain.slice(d3.bisectLeft(times, d.time - AROUND * DAY_MS), d3.bisectRight(times, d.time + AROUND * DAY_MS));
    return near.length < MIN_COMPARE ? null : mean(near);
  });
}

/** One day minus its usual level. */
export interface Change { day: Day; base: Levels; gwh: Record<Source, number | null>; load: number; price: number }

export const changes = (days: Day[], def: Def, base = usual(days, def)): Change[] =>
  days.flatMap((day, i) => {
    const b = base[i];
    if (!b) return [];
    const gwh = Object.fromEntries(SOURCES.map((s) => [s, day.gwh[s] === null || b.gwh[s] === null ? null : day.gwh[s]! - b.gwh[s]!])) as Change["gwh"];
    return [{ day, base: b, gwh, load: day.load - b.load, price: day.price - b.price }];
  });

export interface Gap {
  days: number;                  // low days in the group
  compared: number;              // of them, those with enough days to compare with
  by: Record<Source, number>;    // average change per source, GWh per day
  load: number;                  // average change in demand, GWh per day
  price: number;                 // average price on the low days
  priceChange: number;
  open: number;                  // the gap: extra demand minus the change in wind and solar
  filled: number;                // the change in everything else
}

/** The average change on the low days of a group (all of them, or one year's). */
export function gap(low: Day[], all: Change[], year?: number): Gap {
  const mine = year === undefined ? low : low.filter((d) => d.year === year);
  const ids = new Set(mine.map((d) => d.id));
  // the sum must balance, so a day with a missing flow is left out of every row
  const c = all.filter((x) => ids.has(x.day.id) && x.gwh.imports !== null);
  const avg = (f: (x: Change) => number) => d3.mean(c, f) ?? 0;
  const by = Object.fromEntries(SOURCES.map((s) => [s, avg((x) => x.gwh[s]!)])) as Gap["by"];
  const load = avg((x) => x.load);
  return {
    days: mine.length, compared: c.length, by, load,
    price: d3.mean(mine, (d) => d.price) ?? 0, priceChange: avg((x) => x.price),
    open: load - by.wind - by.solar, filled: d3.sum(FILLERS, (s) => by[s]),
  };
}

// ---- months ----

export interface Month {
  id: string;                    // its dearest low day, which opens the drill-down
  first: number;                 // UTC ms of that day, for the month's name and the order
  days: number; peak: number; year: number;
}

/** The months that have low days. */
export const lowMonths = (low: Day[]): Month[] =>
  d3.groups(low, (d) => d.id.slice(0, 7)).map(([, list]) => {
    const top = list[d3.maxIndex(list, (d) => d.price)];
    return { id: top.id, first: top.time, days: list.length, peak: top.price, year: top.year };
  });

/** The stretch the drill-down shows: the month of a day, plus `pad` days either side. */
export function monthAround(days: Day[], id: string, pad = 3): Day[] {
  const month = id.slice(0, 7), a = days.findIndex((d) => d.id.startsWith(month));
  if (a < 0) return [];
  const b = a + days.filter((d) => d.id.startsWith(month)).length - 1; // days are in date order
  return days.slice(Math.max(0, a - pad), b + pad + 1);
}

// ---- formats of docs/shared-encoding.md ----

const day = d3.utcFormat("%-d %b %Y");
export const dayText = (t: number) => day(new Date(t));
const month = d3.utcFormat("%b %Y");
export const monthText = (t: number) => month(new Date(t));

const whole = d3.format(",.0f"); // d3 writes the minus sign as −
export const wholeText = (v: number | null) => (v === null ? "–" : whole(Math.round(v) || 0));
export const signedText = (v: number | null) => (v === null ? "–" : Math.round(v) > 0 ? `+${whole(v)}` : wholeText(v));
export const percentText = (v: number) => d3.format(".1f")(v);
