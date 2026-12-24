// The chosen months against what is usual for those months, factor by factor, and how closely each moves with imports.
import * as d3 from "d3";
import type { PanelBox } from "../../../kit/kit";
import { INK, VARS } from "../../../shared";
import type { Comparison, Key } from "../model/analysis.ts";
import { side } from "./parts.ts";

interface Line { key: Key; label: string; color?: string; strong?: boolean }
const GROUPS: { title: string; price?: boolean; lines: Line[] }[] = [
  { title: "Trade, GWh a day", lines: [{ key: "net", label: "Net balance", strong: true }] },
  { title: "To be covered, GWh a day", lines: [
    { key: "residual", label: "Demand left after wind + solar", strong: true },
    { key: "demand", label: "Demand" }, { key: "wind", label: "Wind", color: VARS.wind.color }, { key: "solar", label: "Solar", color: VARS.solar.color },
  ] },
  { title: "Supplied by other German plants, GWh a day", lines: [
    { key: "plants", label: "All plants but wind + solar", strong: true },
    { key: "nuclear", label: "Nuclear", color: VARS.nuclear.color }, { key: "coal", label: "Coal", color: VARS.coal.color },
    { key: "gas", label: "Gas", color: VARS.gas.color }, { key: "water", label: "Hydro, biomass, storage", color: VARS.renewables.color },
    { key: "other", label: "Other conventional", color: INK.other },
  ] },
  { title: "Day-ahead price, €/MWh", price: true, lines: [{ key: "gap", label: "Germany minus neighbours", strong: true }, { key: "priceDE", label: "Germany" }, { key: "priceNb", label: "Neighbours" }] },
];

const whole = (v: number) => Math.round(v).toLocaleString("en-US").replace("-", "−");
const plus = (v: number) => `${Math.round(v) > 0 ? "+" : ""}${whole(v)}`;
const strength = (r: number) => (Math.abs(r) >= 0.6 ? "Strong" : Math.abs(r) >= 0.4 ? "Medium" : Math.abs(r) >= 0.15 ? "Weak" : "None");

export function drawCompare(box: PanelBox, { period, usual }: Comparison, links: Map<Key, number>, name: string, same: boolean) {
  const table = d3.select(box.el).selectAll<HTMLTableElement, null>("table").data([null]).join("table").attr("class", "compare");
  table.html("");
  const head = table.append("thead").append("tr");
  head.append("th");
  head.append("th").attr("class", "now").text(name);
  if (!same) head.append("th").text("Usual");
  if (!same) head.append("th").attr("colspan", 2).text("Difference");
  head.append("th").attr("class", "link").text("Moves with imports, day to day");

  for (const group of GROUPS) {
    const body = table.append("tbody");
    body.append("tr").attr("class", "group").append("th").attr("colspan", 6).text(group.title);
    const diff = (l: Line) => (period[l.key] === null || usual[l.key] === null ? null : period[l.key]! - usual[l.key]!);
    // one bar length per unit: all energy rows share it, as do the price rows
    const most = d3.max(GROUPS.filter((g) => !!g.price === !!group.price).flatMap((g) => g.lines), (l) => Math.abs(diff(l) ?? 0)) || 1;
    for (const line of group.lines) {
      const value = (v: number | null) => (v === null ? "–" : line.key === "net" ? plus(v) : line.key === "gap" ? plus(v) : whole(v));
      const row = body.append("tr").classed("strong", !!line.strong);
      const label = row.append("th").attr("scope", "row");
      label.append("i").style("background", line.color ?? "transparent");
      label.append("span").text(line.label);
      row.append("td").attr("class", "now").text(value(period[line.key]));
      if (!same) {
        const d = diff(line);
        row.append("td").text(value(usual[line.key]));
        row.append("td").text(d === null ? "–" : plus(d));
        const width = (Math.abs(d ?? 0) / most) * 50;
        row.append("td").attr("class", "bar").append("b")
          .style("left", `${(d ?? 0) < 0 ? 50 - width : 50}%`).style("width", `${width}%`)
          .style("background", line.key === "net" ? side(d ?? 0) : line.color ?? INK.other);
      }
      const r = links.get(line.key);
      const cell = row.append("td").attr("class", "link");
      if (r === undefined) continue;
      const word = strength(r);
      cell.append("strong").text(word);
      if (word !== "None") cell.append("span").text(r > 0 ? " · rises with imports" : " · falls as imports rise");
    }
  }
}
