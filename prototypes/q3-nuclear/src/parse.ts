// File text to typed rows. Separate from data.ts so the tests can use it on the real file without Vite.
import { csvParse } from "d3";
import { COUNTRIES, type Row } from "./model/q3.ts";

const number = (s: string | undefined) => {
  if (s === undefined || s.trim() === "" || Number.isNaN(Number(s))) throw new Error(`data: not a number: "${s}"`);
  return Number(s);
};

export function parseRows(text: string): Row[] {
  return csvParse(text).map((r) => ({
    date: r.date!,
    nuclear: number(r.gen_Nuclear),
    lignite: number(r.gen_Lignite),
    hardCoal: number(r["gen_Hard coal"]),
    gas: number(r["gen_Fossil gas"]),
    biomass: number(r.gen_Biomass),
    hydro: number(r.gen_Hydropower),
    windOff: number(r["gen_Wind offshore"]),
    windOn: number(r["gen_Wind onshore"]),
    solar: number(r.gen_Photovoltaics),
    otherRen: number(r["gen_Other renewable"]),
    pumped: number(r["gen_Hydro pumped storage"]),
    otherConv: number(r["gen_Other conventional"]),
    load: number(r["load_grid load"]),
    netExport: r["flow_Net export"] ? number(r["flow_Net export"]) : null,
    countries: Object.fromEntries(COUNTRIES.map((c) => {
      const out = r[`flow_${c} (export)`], into = r[`flow_${c} (import)`];
      return [c, out && into ? number(out) + number(into) : null];
    })) as Row["countries"],
  }));
}
