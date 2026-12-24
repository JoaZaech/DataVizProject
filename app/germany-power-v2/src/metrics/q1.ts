// Q1: every number the page draws or quotes. Pure functions. Energy in TWh, shares in percent (0-100).

export type Grain = "day" | "week" | "month";

export interface Period {
  start: number; // UTC ms of its first day
  t: number; // its middle, for the time axis
  wind: number; solar: number; other: number; conventional: number; total: number;
  share: number; // renewables of generation; includes pumped storage (domain D1)
  windSolar: number; // wind + solar of generation
}

const GROUPS = {
  wind: ["gen_Wind offshore", "gen_Wind onshore"],
  solar: ["gen_Photovoltaics"],
  other: ["gen_Biomass", "gen_Hydropower", "gen_Other renewable", "gen_Hydro pumped storage"],
  conventional: ["gen_Nuclear", "gen_Lignite", "gen_Hard coal", "gen_Fossil gas", "gen_Other conventional"],
};
const NAMES = Object.keys(GROUPS) as (keyof typeof GROUPS)[];
const DAY = 86_400_000;

function period(start: number, end: number, [wind, solar, other, conventional]: number[]): Period {
  const total = wind + solar + other + conventional;
  return {
    start, t: (start + end) / 2, wind, solar, other, conventional, total,
    share: (100 * (wind + solar + other)) / total,
    windSolar: (100 * (wind + solar)) / total,
  };
}

/** Daily CSV rows (MWh, no quoted fields). A missing column or value throws rather than counting as zero. */
export function daily(csv: string): Period[] {
  const [head, ...lines] = csv.trim().split(/\r?\n/);
  const names = head.split(",");
  const at = (name: string) => {
    const i = names.indexOf(name);
    if (i < 0) throw new Error(`data: no column "${name}"`);
    return i;
  };
  const date = at("date");
  const columns = NAMES.map((g) => GROUPS[g].map(at));
  return lines.map((line) => {
    const cells = line.split(",");
    const start = Date.parse(cells[date]);
    const sums = columns.map((cols) => cols.reduce((s, i) => {
      const v = cells[i] === "" ? NaN : Number(cells[i]);
      if (!Number.isFinite(v)) throw new Error(`data: ${names[i]} is empty or not a number on ${cells[date]}`);
      return s + v / 1e6;
    }, 0));
    return period(start, start + DAY, sums);
  });
}

/** Days summed to weeks (Monday first) or months. An incomplete week is left out: its TWh would read as a dip. */
export function grouped(days: Period[], grain: Grain): Period[] {
  if (grain === "day") return days;
  const first = (t: number) => {
    const d = new Date(t);
    return grain === "month" ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) : t - ((d.getUTCDay() + 6) % 7) * DAY;
  };
  const groups = new Map<number, { n: number; sums: number[] }>();
  for (const day of days) {
    const key = first(day.start);
    const group = groups.get(key) ?? groups.set(key, { n: 0, sums: [0, 0, 0, 0] }).get(key)!;
    group.n++;
    NAMES.forEach((name, i) => (group.sums[i] += day[name]));
  }
  return [...groups].filter(([, g]) => grain === "month" || g.n === 7).map(([start, g]) => {
    const d = new Date(start);
    const end = grain === "month" ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) : start + 7 * DAY;
    return period(start, end, g.sums);
  });
}

/** Only the ticked renewable sources against conventional: a hidden one leaves the sum and the total, so the two shares still add to 100 %. */
export function keep(periods: Period[], off: ReadonlySet<string>): Period[] {
  const on = (id: "wind" | "solar" | "other", v: number) => (off.has(id) ? 0 : v);
  return periods.map((p) => ({ ...period(p.start, p.start, [on("wind", p.wind), on("solar", p.solar), on("other", p.other), p.conventional]), t: p.t }));
}

/** One share range, in tens, holding every day of the selection and both 12-month means: zooming in time never stretches the lines. */
export function shareRange(days: Period[], means: { value: number }[]): [number, number] {
  const all = [...days.map((d) => d.share), ...means.flatMap((m) => [m.value, 100 - m.value])];
  return [Math.floor(Math.min(...all) / 10) * 10, Math.ceil(Math.max(...all) / 10) * 10];
}

/** Mean of the monthly shares over the last 12 months (data card renewable_share_roll12). The first 11 average what exists: `n`. */
export const trend = (months: Period[]) =>
  months.map((m, i) => {
    const last = months.slice(Math.max(0, i - 11), i + 1);
    return { t: m.t, value: last.reduce((s, p) => s + p.share, 0) / last.length, n: last.length };
  });

/** "More than": a share equal to the limit is not over it. Compared unrounded. */
export const countOver = (months: Period[], of: "share" | "windSolar", limit: number) => months.filter((m) => m[of] > limit).length;

/** The grain a visible stretch of time is drawn at. Zoomed out it is months: days there are noise. */
export const grainFor = (span: number): Grain => (span <= 92 * DAY ? "day" : span <= 550 * DAY ? "week" : "month");

export const MIN_SPAN = 31 * DAY; // closer than a month, a few days are stretched across the whole width
/** A stretch of time kept inside the data and no shorter than a month. */
export function within([a, b]: [number, number], [lo, hi]: [number, number]): [number, number] {
  const size = Math.min(hi - lo, Math.max(MIN_SPAN, Math.abs(b - a)));
  const from = Math.max(lo, Math.min(hi - size, (a + b - size) / 2));
  return [from, from + size];
}
