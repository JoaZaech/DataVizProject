// Two bars side by side, before and now, with one plain sentence under each pair.
import * as d3 from "d3";
import { svgIn, type PanelBox } from "../../../kit/kit";
import { textWidth } from "./parts.ts";

export interface Pair { name: string; note: string; bars: { label: string; value: number; color: string }[] }

export function drawPairs(box: PanelBox, label: string, pairs: Pair[], format: (v: number) => string) {
  const svg = svgIn(box, label);
  const bars = pairs.flatMap((p, group) => p.bars.map((b, i) => ({ ...b, id: `${group}-${i}`, group, i })));
  type Bar = (typeof bars)[number];
  const left = d3.max(bars, (b) => textWidth(svg, b.label))! + 10;
  const figure = d3.max(bars, (b) => textWidth(svg, format(b.value), "value"))! + 8;
  const x = d3.scaleLinear([0, d3.max(bars, (b) => b.value) || 1], [left, box.width - figure]);
  const each = Math.min(120, box.height / pairs.length), thick = Math.min(24, (each - 46) / 2);
  const top = (b: { group: number; i: number }) => b.group * each + 20 + b.i * (thick + 4);
  const g = svg.selectAll<SVGGElement, Bar>("g.pair").data(bars, (b) => b.id).join((enter) => {
    const g = enter.append("g").attr("class", "pair");
    g.append("rect");
    g.append("text").attr("class", "tick name").attr("dy", ".35em");
    g.append("text").attr("class", "value").attr("dy", ".35em");
    return g;
  });
  g.select("rect").attr("x", left).attr("y", top).attr("height", thick).attr("width", (b) => Math.max(0, x(b.value) - left)).attr("fill", (b) => b.color);
  g.select("text.name").attr("x", 0).attr("y", (b) => top(b) + thick / 2).text((b) => b.label);
  g.select("text.value").attr("x", (b) => x(b.value) + 6).attr("y", (b) => top(b) + thick / 2).text((b) => format(b.value));
  svg.selectAll<SVGTextElement, Pair>("text.group").data(pairs).join("text").attr("class", "value group")
    .attr("x", 0).attr("y", (_, i) => i * each + 14).text((p) => p.name);
  svg.selectAll<SVGTextElement, Pair>("text.said").data(pairs).join("text").attr("class", "tick said")
    .attr("x", 0).attr("y", (p, i) => top({ group: i, i: p.bars.length - 1 }) + thick + 16).text((p) => p.note);
}
