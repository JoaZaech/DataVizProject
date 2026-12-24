// Numbers and dates as docs/shared-encoding.md writes them, with Q3's one decimal.
import { utcFormat } from "d3";
import { VARS } from "../../../shared";
import { DAY, utc, type SeriesId } from "../model/q3.ts";

export const level = (v: number | null) =>
  v === null ? "–" : (Math.abs(v) < 0.05 ? 0 : v).toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace("-", "−");

export const signed = (v: number | null) => (v !== null && v >= 0.05 ? `+${level(v)}` : level(v));

const fmt = (f: string) => (iso: string) => utcFormat(f)(new Date(utc(iso)));
const day = fmt("%-d %b %Y");
export const span = (first: string, last: string) => (first === last ? day(first) : `${day(first)} – ${day(last)}`);

/** One hue per source (docs/colors.md); parts take their group's hue, countries are net imports. */
export function colour(id: SeriesId): string {
  const hue: Partial<Record<SeriesId, string>> = {
    nuclear: VARS.nuclear.color, coal: VARS.coal.color, lignite: VARS.coal.color, hardCoal: VARS.coal.color, gas: VARS.gas.color,
    otherConv: "#B5ABA3", load: "#333333", netImports: VARS.netImports.color,
    renewables: VARS.renewables.color, windOn: VARS.renewables.color, windOff: VARS.renewables.color, solar: VARS.renewables.color,
    hydro: VARS.renewables.color, biomass: VARS.renewables.color, pumped: VARS.renewables.color, otherRen: VARS.renewables.color,
  };
  return hue[id] ?? VARS.netImports.color;
}

/** Month starts inside a window, as day offsets from its first day. */
export function monthTicks(first: string, days: number): { at: number; text: string }[] {
  const out = [];
  for (let at = 0; at < days - 20; at++) { // a label sits mid-month: none for a month cut off at the end
    const d = new Date(utc(first) + at * DAY);
    if (d.getUTCDate() === 1) out.push({ at, text: utcFormat("%b")(d) });
  }
  return out;
}
