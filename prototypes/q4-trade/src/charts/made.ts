// What Germany made, source by source: the same months before (grey) and now (the source's hue).
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { SUPPLY, type Change } from "../model/analysis.ts";
import { textWidth } from "./parts.ts";
import { SOURCE, whole } from "./sources.ts";

export const moved = (v: number) => `${Math.round(v) > 0 ? "+" : ""}${whole(v)}`;

export function drawMade(box: PanelBox, c: Change, names: [string, string], ui: Ui) {
  const svg = svgIn(box, "Electricity made in Germany by source, before and now, GWh a day");
  const way = Math.sign(d3.sum(SUPPLY, (k) => c.now[k] - c.before[k])) || 1;
  const rows = d3.sort(SUPPLY.map((k) => ({ id: k, ...SOURCE[k], before: c.before[k], now: c.now[k], change: c.now[k] - c.before[k] })), (r) => -way * r.change);
  type Row = (typeof rows)[number];
  const left = textWidth(svg, "Water + biomass", "value") + 10, column = textWidth(svg, "change", "tick") + 14;
  const x = d3.scaleLinear([0, d3.max(rows, (r) => Math.max(r.before, r.now)) || 1], [left, box.width - column - textWidth(svg, "0,000", "tick") - 8]);
  const head = 26, each = Math.min(48, (box.height - head) / rows.length), thick = Math.min(14, (each - 8) / 2);
  svg.selectAll<SVGTextElement, string>("text.head").data([`Grey: same months 2021–22 · colour: ${names[1]}`]).join("text").attr("class", "tick head")
    .attr("x", 0).attr("y", 11).text((d) => d);
  svg.selectAll<SVGTextElement, string>("text.column").data(["change"]).join("text").attr("class", "tick column").attr("text-anchor", "end")
    .attr("x", box.width - 2).attr("y", box.width > 480 ? 11 : head - 2).text((d) => d);
  const g = svg.selectAll<SVGGElement, Row>("g.source").data(rows, (r) => r.id).join((enter) => {
    const g = enter.append("g").attr("class", "source");
    g.append("rect").attr("class", "slot").attr("fill", "transparent");
    g.append("text").attr("class", "value name").attr("dy", ".35em");
    for (const which of ["before", "now"]) {
      g.append("rect").attr("class", which);
      g.append("text").attr("class", `tick ${which}`).attr("dy", ".35em");
    }
    g.append("text").attr("class", "value change").attr("text-anchor", "end").attr("dy", ".35em");
    return g;
  });
  g.order().attr("transform", (_, i) => `translate(0,${head + i * each + 4})`);
  g.select("rect.slot").attr("width", box.width).attr("height", each);
  g.select("text.name").attr("x", 0).attr("y", thick).text((r) => r.name);
  g.select("rect.before").attr("x", left).attr("y", 0).attr("height", thick).attr("width", (r) => Math.max(0, x(r.before) - left)).attr("fill", INK.context);
  g.select("rect.now").attr("x", left).attr("y", thick + 1).attr("height", thick).attr("width", (r) => Math.max(0, x(r.now) - left)).attr("fill", (r) => r.color);
  g.select("text.before").attr("x", (r) => x(r.before) + 5).attr("y", thick / 2).text((r) => whole(r.before));
  g.select("text.now").attr("x", (r) => x(r.now) + 5).attr("y", thick * 1.5 + 1).text((r) => whole(r.now));
  g.select("text.change").attr("x", box.width - 2).attr("y", thick)
    .attr("class", (r) => `value change ${Math.round(r.change) < 0 ? "less" : Math.round(r.change) > 0 ? "more" : ""}`).text((r) => moved(r.change));
  g.on("pointermove", (e: PointerEvent, r) => ui.tip([[r.name, "GWh a day"], [names[0], whole(r.before)], [names[1], whole(r.now)]], e))
    .on("pointerleave", () => ui.tip(null));
}
