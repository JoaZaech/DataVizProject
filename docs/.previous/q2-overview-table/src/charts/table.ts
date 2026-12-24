// The figures to quote: before, during and after on the same months; with a month chosen, that month in the same years.
import * as d3 from "d3";
import type { PanelBox } from "../../../kit/kit";
import { compare, type Analysis, type Column, type Figures } from "../model/q2";
import { amount } from "./common";

const short = d3.utcFormat("%b");
export const monthsName = (months: number[]) => {
  const name = (m: number) => short(new Date(Date.UTC(2000, m - 1, 1)));
  return months.length === 1 ? name(months[0]) : `${name(months[0])}–${name(months[months.length - 1])}`;
};

export function drawTable(box: PanelBox, a: Analysis, chosen: string | null) {
  const columns = compare(a, chosen);
  const phase = (c: Column) => {
    const inside = c.months.filter((m) => { const key = `${c.year}-${String(m).padStart(2, "0")}`; return key >= a.crisis.first.key && key <= a.crisis.last.key; }).length;
    return inside === c.months.length ? "Crisis" : inside ? "Partly crisis" : `${c.year}-12` < a.crisis.first.key || c.year === a.years[0] ? "Before" : "After";
  };
  const row = (label: string, f: keyof Figures) => ({ label, cells: columns.map((c) => amount(c.values[f])) });
  const groups = [
    { head: "Price", rows: [
      row("Average, €/MWh", "price"),
      ...(chosen ? [row("Highest day, €/MWh", "highest")] : []),
      row("Neighbours’ average", "neighbours"),
      row(`Days above €${amount(a.high)}`, "dear"),
    ] },
    { head: "System, GWh per day", rows: [
      row("Demand", "demand"), row("Wind + solar", "windsolar"), row("Coal", "coal"), row("Gas", "gas"), row("Nuclear", "nuclear"),
      row("Net exports", "exports"), row("of which to France", "france"),
    ] },
  ];
  const table = d3.select(box.el).selectAll<HTMLTableElement, null>("table").data([null]).join("table").attr("class", "q-facts");
  const lines = [
    { cls: "years", cells: ["", ...columns.map((c) => (chosen ? `${monthsName(c.months)} ${c.year}` : String(c.year)))] },
    { cls: "phase", cells: ["", ...columns.map(phase)] },
    ...groups.flatMap((g) => [{ cls: "head", cells: [g.head, ...columns.map(() => "")] }, ...g.rows.map((r) => ({ cls: "", cells: [r.label, ...r.cells] }))]),
  ];
  table.selectAll("tr").data(lines).join("tr").attr("class", (l) => l.cls)
    .selectAll("td").data((l) => l.cells).join("td").text((d) => d);
}
