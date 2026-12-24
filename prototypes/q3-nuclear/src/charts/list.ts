// A list to investigate from: each row's before, after and change; a click charts that row over time.
import * as d3 from "d3";
import { svgIn, type PanelBox, type State, type Ui } from "../../../kit/kit";
import { label, type Change, type SeriesId } from "../model/q3.ts";
import { colour, level, signed } from "./format.ts";

export interface ListRow extends Change { part: boolean }

export function drawList(box: PanelBox, rows: ListRow[], name: string, state: State, ui: Ui) {
  const svg = svgIn(box, `${name}: before, after and change in GWh/day`);
  const head = 20, h = Math.min(30, (box.height - head) / rows.length);
  const names = Math.min(150, box.width * 0.34), num = 56;
  const before = names + num, after = before + num;
  const left = after + 14 + 52, right = box.width - 52; // 52 px of room for a value label on either end
  const [lo, hi] = d3.extent([0, ...rows.map((r) => r.change ?? 0)]) as [number, number];
  const x = d3.scaleLinear([lo, hi || 1], [left, Math.max(left, right)]);

  svg.selectAll("g.headings").data([null]).join("g").attr("class", "headings tick")
    .selectAll("text").data([["Before", before], ["After", after], ["Change", x(0)]] as [string, number][]).join("text")
    .attr("x", (d) => d[1]).attr("y", 12).attr("text-anchor", (_, i) => (i < 2 ? "end" : "middle")).text((d) => d[0]);

  const row = svg.selectAll<SVGGElement, ListRow>("g.row").data(rows, (d) => d.id).join((enter) => {
    const g = enter.append("g").attr("class", "row").attr("tabindex", 0).attr("role", "button");
    g.append("rect").attr("class", "back");
    g.append("rect").attr("class", "bar");
    for (const c of ["name", "before", "after", "change"]) g.append("text").attr("class", c).attr("dy", ".35em");
    return g;
  });
  row.attr("transform", (_, i) => `translate(0,${head + i * h})`)
    .attr("aria-pressed", (d) => state.selected === d.id)
    .attr("aria-label", (d) => `${label(d.id)}: before ${level(d.before)}, after ${level(d.after)}, change ${signed(d.change)} GWh/day`)
    .classed("part", (d) => d.part)
    .on("click", (_, d) => ui.select(d.id))
    .on("keydown", (e: KeyboardEvent, d) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ui.select(d.id); } });
  row.select("rect.back").attr("width", box.width).attr("height", h).attr("class", (d) => (state.selected === d.id ? "back picked" : "back"));
  const mid = h / 2;
  row.select("text.name").attr("x", (d) => (d.part ? 16 : 2)).attr("y", mid).text((d) => label(d.id));
  row.select("text.before").attr("x", before).attr("y", mid).attr("text-anchor", "end").text((d) => level(d.before));
  row.select("text.after").attr("x", after).attr("y", mid).attr("text-anchor", "end").text((d) => level(d.after));
  row.select("rect.bar")
    .attr("x", (d) => Math.min(x(0), x(d.change ?? 0))).attr("width", (d) => Math.abs(x(d.change ?? 0) - x(0)))
    .attr("y", (d) => mid - (d.part ? 0.22 : 0.33) * h).attr("height", (d) => (d.part ? 0.44 : 0.66) * h)
    .attr("fill", (d) => colour(d.id as SeriesId)).attr("fill-opacity", (d) => (d.part ? 0.6 : 1));
  row.select("text.change")
    .attr("x", (d) => x(d.change ?? 0) + ((d.change ?? 0) < 0 ? -5 : 5)).attr("y", mid)
    .attr("text-anchor", (d) => ((d.change ?? 0) < 0 ? "end" : "start")).text((d) => signed(d.change));
  svg.selectAll("line.zero").data([x(0)]).join("line").attr("class", "zero").attr("x1", x(0)).attr("x2", x(0))
    .attr("y1", head).attr("y2", head + rows.length * h).attr("pointer-events", "none");
}
