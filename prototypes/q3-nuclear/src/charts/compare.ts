// The picked series over time: the year before and the year after on one calendar axis, two plain lines.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { WINDOWS, label, zeroDomain, type Bucket, type SeriesId } from "../model/q3.ts";
import { colour, level, monthTicks, signed, span } from "./format.ts";

export function drawCompare(box: PanelBox, id: SeriesId, years: Bucket[][], ui: Ui) {
  const svg = svgIn(box, `${label(id)} in GWh/day, the year before and the year after 15 April 2023`);
  const left = 48, right = box.width - 8, top = 24, bottom = box.height - 24;
  const all = years.flat().map((b) => b.values[id]);
  const size = d3.max(all, (v) => Math.abs(v ?? 0))!;
  const y = ui.axis(svg, {
    id: "compare", side: "left", range: [bottom, top], cross: [left, right], zero: true,
    base: zeroDomain(all, size > 400 ? 200 : size > 100 ? 100 : size > 20 ? 20 : 5),
  });
  const x = d3.scaleLinear([0, 366], [left, right]);
  const at = (b: Bucket) => x((b.from + b.to) / 2);
  const stroke = [INK.context, colour(id)];

  svg.selectAll("g.months").data([null]).join("g").attr("class", "months tick")
    .selectAll("text").data(monthTicks(WINDOWS[0].first, 365)).join("text")
    .attr("x", (t) => x(t.at + 15)).attr("y", bottom + 18).attr("text-anchor", "middle").text((t) => t.text);
  svg.selectAll("path.year").data(years).join("path").attr("class", "year").attr("fill", "none")
    .attr("stroke", (_, k) => stroke[k]).attr("stroke-width", years[0].length > 100 ? 1 : 2)
    .attr("d", (list) => d3.line<Bucket>().defined((b) => b.values[id] !== null).x(at).y((b) => y(b.values[id]!))(list));
  const key = svg.selectAll<SVGGElement, string>("g.key").data(["Before", "After"]).join((enter) => {
    const g = enter.append("g").attr("class", "key tick");
    g.append("line").attr("x2", 18).attr("y1", 8).attr("y2", 8).attr("stroke-width", 2);
    g.append("text").attr("x", 24).attr("y", 12);
    return g;
  });
  key.attr("transform", (_, k) => `translate(${left + k * 80},0)`);
  key.select("line").attr("stroke", (_, k) => stroke[k]);
  key.select("text").text((d) => d);

  const cross = svg.selectAll<SVGGElement, null>("g.cross").data([null]).join("g").attr("class", "cross").attr("pointer-events", "none");
  const hide = () => { cross.selectAll("*").remove(); ui.tip(null); };
  svg.on("pointermove", (e: PointerEvent) => {
    const day = x.invert(d3.pointer(e)[0]);
    const i = years[0].findIndex((b) => day >= b.from && day < b.to);
    if (i < 0) return hide();
    const pair = years.map((list) => list[Math.min(i, list.length - 1)]);
    cross.selectAll("line").data([at(pair[0])]).join("line").attr("stroke", "var(--line)")
      .attr("x1", (d) => d).attr("x2", (d) => d).attr("y1", top).attr("y2", bottom);
    cross.selectAll("circle").data(pair.filter((b) => b.values[id] !== null)).join("circle")
      .attr("cx", at).attr("cy", (b) => y(b.values[id]!)).attr("r", 3.5).attr("fill", (b) => stroke[pair.indexOf(b)]);
    const [b, a] = pair, v = b.values[id], w = a.values[id];
    ui.tip([
      [label(id), "GWh/day"],
      [span(b.first, b.last), level(v)],
      [span(a.first, a.last), level(w)],
      ["Change", v === null || w === null ? "–" : signed(w - v)],
    ], e);
  }).on("pointerleave", hide);
  cross.raise();
}
