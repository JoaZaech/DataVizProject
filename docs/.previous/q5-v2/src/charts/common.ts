// Names and colours of the sources (docs/colors.md), shared by the table, the area chart and the day card.
import { INK, VARS } from "../../../shared";
import type { Source } from "../model/q5";

export const SOURCE: Record<Source, { label: string; color: string }> = {
  wind: VARS.wind, solar: VARS.solar, otherRenewable: VARS.otherRenewable,
  nuclear: VARS.nuclear, coal: VARS.coal, gas: VARS.gas,
  otherConventional: { label: "Other conventional", color: "#B5ABA3" },
  imports: VARS.netImports,
};
export const LOW = INK.highlight; // a day that counts as low
export const PLAIN = "#c9c3bd";   // every other day

export const swatch = (color: string) => `<i style="background:${color}"></i>`;
