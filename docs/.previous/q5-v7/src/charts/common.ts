// Names and colours of the sources (docs/colors.md), shared by the gap bars, the area chart and the day card.
import * as d3 from "d3";
import { VARS } from "../../../shared";
import type { Source } from "../model/q5";

export interface Group { id: string; label: string; color: string; sources: Source[]; dark?: boolean } // dark: white text on it
/** Six groups, bottom of the stack first. */
export const GROUPS: Group[] = [
  { id: "wind", ...VARS.wind, sources: ["wind"] },
  { id: "solar", ...VARS.solar, sources: ["solar"] },
  { id: "other", label: "Other", color: "#B5ABA3", sources: ["otherRenewable", "nuclear", "otherConventional"] },
  { id: "coal", ...VARS.coal, sources: ["coal"], dark: true },
  { id: "gas", ...VARS.gas, sources: ["gas"] },
  { id: "imports", ...VARS.netImports, sources: ["imports"] },
];
/** A group's value: the sum of its sources, null where one is missing. */
export const grouped = (of: Record<Source, number | null>, { sources }: Group) =>
  sources.some((s) => of[s] === null) ? null : sources.reduce((sum, s) => sum + of[s]!, 0);
/** A low day is coloured by its price, from amber to dark red. */
export const priceColor = d3.scaleLinear<string>([50, 150, 400], ["#F0A830", "#CC4B1C", "#6E0F2E"]).interpolate(d3.interpolateLab).clamp(true);
export const PLAIN = "#c9c3bd";   // every other day

export const swatch = (color: string) => `<i style="background:${color}"></i>`;
