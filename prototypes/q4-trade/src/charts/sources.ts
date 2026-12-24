// Names and hues of the sources, on the analysis.
import { INK, VARS } from "../../../shared";
import type { Source } from "../model/analysis.ts";

export const SOURCE: Record<Source, { name: string; color: string }> = {
  wind: { name: "Wind", color: VARS.wind.color },
  solar: { name: "Solar", color: VARS.solar.color },
  water: { name: "Water + biomass", color: VARS.renewables.color },
  nuclear: { name: "Nuclear", color: VARS.nuclear.color },
  coal: { name: "Coal", color: VARS.coal.color },
  gas: { name: "Gas", color: VARS.gas.color },
  other: { name: "Other", color: INK.other },
};

export const whole = (v: number) => Math.round(v).toLocaleString("en-US").replace("-", "−");
