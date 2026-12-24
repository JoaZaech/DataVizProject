// Names and hues of what covers demand, shared by the analysis charts.
import { INK, VARS } from "../../../shared";
import type { Source } from "../model/analysis.ts";

export const SOURCE: Record<Source, { name: string; short: string; color: string; ink: string }> = {
  wind: { name: "Wind", short: "wind", color: VARS.wind.color, ink: "#222" },
  solar: { name: "Solar", short: "sun", color: VARS.solar.color, ink: "#222" },
  water: { name: "Water + biomass", short: "water", color: VARS.renewables.color, ink: "#fff" },
  nuclear: { name: "Nuclear", short: "nuclear", color: VARS.nuclear.color, ink: "#fff" },
  coal: { name: "Coal", short: "coal", color: VARS.coal.color, ink: "#fff" },
  gas: { name: "Gas", short: "gas", color: VARS.gas.color, ink: "#222" },
  other: { name: "Other", short: "other", color: INK.other, ink: "#fff" },
};

export const whole = (v: number) => Math.round(v).toLocaleString("en-US").replace("-", "−");
