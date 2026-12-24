// How closely each factor moves with the daily price: one dot per factor on −1 to +1. A click shows its days.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import type { Analysis, Correlation, FactorId } from "../model/q2";

const two = (v: number) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(2)}`;
const HEADINGS = ["Drivers", "Responses"];

export function drawFactors(box: PanelBox, a: Analysis, chosen: FactorId, ui: Ui) {
  const svg = svgIn(box, "Correlation of each factor with the daily price");
  const left = 4, right = box.width - 8, top = 2, bottom = box.height - 20;
  const groups = [a.correlations.filter((c) => c.driver), a.correlations.filter((c) => !c.driver)];
  // every row is a label line over its own scale line; each group has a heading
  const HEAD = 18, row = Math.max(22, Math.min(40, (bottom - top - 2 * HEAD) / a.correlations.length));
  const rows: (Correlation & { y: number })[] = [], heads: { text: string; y: number }[] = [];
  let at = top;
  groups.forEach((g, i) => {
    heads.push({ text: HEADINGS[i], y: at + 12 });
    at += HEAD;
    for (const c of g) { rows.push({ ...c, y: at }); at += row; }
  });
  const x = d3.scaleLinear([-1, 1], [left + 6, right - 6]);

  svg.selectAll("text.head").data(heads).join("text").attr("class", "head").attr("x", left).attr("y", (d) => d.y)
    .style("font-weight", "600").style("fill", "var(--muted)").text((d) => d.text);

  const item = svg.selectAll<SVGGElement, (typeof rows)[number]>("g.factor").data(rows, (d) => d.id).join((enter) => {
    const g = enter.append("g").attr("class", "factor").attr("tabindex", 0).attr("role", "button");
    g.append("rect").attr("class", "hit").attr("fill", "transparent");
    g.append("text").attr("class", "name");
    g.append("text").attr("class", "r").attr("text-anchor", "end");
    g.append("line").attr("class", "rail").style("stroke", "var(--grid)");
    g.append("line").attr("class", "nil").style("stroke", "var(--strong)");
    g.append("line").attr("class", "stem").style("stroke", INK.average);
    g.append("circle");
    return g;
  });
  item.attr("data-factor", (d) => d.id).attr("aria-pressed", (d) => String(d.id === chosen)).attr("aria-label", (d) => `${d.label} ${two(d.r)}`)
    .on("click", (_, d) => ui.select(d.id))
    .on("keydown", (e: KeyboardEvent, d) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ui.select(d.id); } });
  const dot = (d: (typeof rows)[number]) => d.y + row - 8;
  item.select("rect.hit").attr("x", 0).attr("y", (d) => d.y).attr("width", Math.max(0, box.width)).attr("height", row);
  item.select("text.name").attr("x", left).attr("y", (d) => d.y + 11).text((d) => d.label)
    .style("font-weight", (d) => (d.id === chosen ? "600" : "400")).style("fill", "var(--head)");
  item.select("text.r").attr("x", right).attr("y", (d) => d.y + 11).text((d) => two(d.r))
    .style("font-weight", (d) => (d.id === chosen ? "600" : "400")).style("fill", "var(--head)");
  item.select("line.rail").attr("x1", x(-1)).attr("x2", x(1)).attr("y1", dot).attr("y2", dot);
  item.select("line.nil").attr("x1", x(0)).attr("x2", x(0)).attr("y1", (d) => dot(d) - 7).attr("y2", (d) => dot(d) + 7);
  item.select("line.stem").attr("x1", x(0)).attr("x2", (d) => x(d.r)).attr("y1", dot).attr("y2", dot)
    .style("stroke-width", (d) => (d.id === chosen ? "3px" : "1.5px"));
  item.select("circle").attr("cx", (d) => x(d.r)).attr("cy", dot).attr("r", (d) => (d.id === chosen ? 6 : 4.5))
    .style("fill", (d) => (d.id === chosen ? INK.average : "var(--surface)")).style("stroke", INK.average).style("stroke-width", "1.5px");

  svg.selectAll("text.end").data([-1, 0, 1]).join("text").attr("class", "end").attr("x", (v) => x(v)).attr("y", at + 14)
    .attr("text-anchor", (v) => (v < 0 ? "start" : v > 0 ? "end" : "middle")).style("fill", "var(--muted)")
    .text((v) => (v ? `${v < 0 ? "−" : "+"}1` : "0"));
}
