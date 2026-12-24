// The figures of the selected period beside the compared one, with the change as a bar from zero.
import * as d3 from "d3";
import type { PanelBox } from "../../../kit/kit";
import { INK, VARS } from "../../../shared";
import type { Figures } from "../model/why.ts";
import { signed, twh } from "./format.ts";
import { side } from "./parts.ts";

interface Line { key: keyof Figures; label: string; color?: string; strong?: boolean }
const GROUPS: { title: string; price?: boolean; lines: Line[] }[] = [
  { title: "Trade, TWh", lines: [{ key: "net", label: "Net balance", strong: true }, { key: "imports", label: "Imports", color: VARS.imports.color }, { key: "exports", label: "Exports", color: VARS.exports.color }] },
  { title: "Demand and generation, TWh", lines: [
    { key: "demand", label: "Demand", strong: true }, { key: "generation", label: "Generation", strong: true },
    { key: "renewables", label: "Renewables", color: VARS.renewables.color }, { key: "coal", label: "Coal", color: VARS.coal.color },
    { key: "gas", label: "Gas", color: VARS.gas.color }, { key: "nuclear", label: "Nuclear", color: VARS.nuclear.color },
    { key: "other", label: "Other conventional" },
  ] },
  { title: "Day-ahead price, €/MWh (average)", price: true, lines: [{ key: "priceDE", label: "Germany" }, { key: "priceNb", label: "Neighbours" }, { key: "gap", label: "Germany − neighbours", strong: true }] },
];

const euro = (v: number) => Math.round(v).toLocaleString("en-US").replace("-", "−");
const value = (v: number | null, line: Line, price?: boolean) =>
  v === null ? "–" : price ? (line.key === "gap" && Math.round(v) > 0 ? "+" : "") + euro(v) : line.key === "net" ? signed(v) : twh(v);
const change = (v: number, price?: boolean) => (price ? `${Math.round(v) > 0 ? "+" : ""}${euro(v)}` : signed(v));

export function drawChange(box: PanelBox, selected: Figures, compared: Figures | null, names: [string, string | null]) {
  const table = d3.select(box.el).selectAll<HTMLTableElement, null>("table").data([null]).join("table").attr("class", "change");
  table.selectAll("*").remove();
  const head = table.append("thead").append("tr");
  head.append("th");
  if (compared) head.append("th").text(names[1]!);
  head.append("th").attr("class", "now").text(names[0]);
  if (compared) head.append("th").attr("colspan", 2).text("Change");

  for (const group of GROUPS) {
    const body = table.append("tbody");
    body.append("tr").attr("class", "group").append("th").attr("colspan", 5).text(group.title);
    const diff = (l: Line) => {
      const a = compared?.[l.key], b = selected[l.key];
      return a === null || a === undefined || b === null ? null : b - a;
    };
    const most = d3.max(group.lines, (l) => Math.abs(diff(l) ?? 0)) || 1; // one bar length per unit
    for (const line of group.lines) {
      const row = body.append("tr").classed("strong", !!line.strong);
      const name = row.append("th").attr("scope", "row");
      name.append("i").style("background", line.color ?? "transparent");
      name.append("span").text(line.label);
      if (compared) row.append("td").text(value(compared[line.key], line, group.price));
      row.append("td").attr("class", "now").text(value(selected[line.key], line, group.price));
      if (!compared) continue;
      const d = diff(line);
      row.append("td").text(d === null ? "–" : change(d, group.price));
      const width = (Math.abs(d ?? 0) / most) * 50;
      row.append("td").attr("class", "bar").append("b")
        .style("left", `${(d ?? 0) < 0 ? 50 - width : 50}%`).style("width", `${width}%`)
        .style("background", line.key === "net" ? side(d ?? 0) : line.color ?? INK.other);
    }
  }
}
