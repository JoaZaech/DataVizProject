// Supply over time: stacked daily means per interval, the year before beside the year after.
import * as d3 from "d3";
import { svgIn, type PanelBox, type State, type Ui } from "../../../kit/kit";
import { STACK, WINDOWS, label, zeroDomain, type Bucket, type SourceId } from "../model/q3.ts";
import { colour, level, monthTicks, signed, span } from "./format.ts";

const GAP = 34; // between the two years; the shutdown sits in it

export function drawSupply(box: PanelBox, years: Bucket[][], state: State, ui: Ui) {
  const svg = svgIn(box, "Supply per source in GWh/day, the year before and the year after 15 April 2023");
  const left = 48, right = box.width - 4, top = 24, bottom = box.height - 24;
  const shown = STACK.filter((id) => !state.hidden.has(id));
  const stack = d3.stack<Bucket, SourceId>().keys(shown).value((b, id) => b.values[id] ?? 0).offset(d3.stackOffsetDiverging);
  const layers = years.map((list) => stack(list));
  const y = ui.axis(svg, {
    id: "supply", side: "left", range: [bottom, top], cross: [left, right], zero: true,
    base: zeroDomain(layers.flat(3), 200),
  });
  const width = (right - left - GAP) / 2;
  const days = years.map((list) => list[list.length - 1].to);
  const x0 = [left, left + width + GAP];
  const x = (k: number, day: number) => x0[k] + (day / days[k]) * width;

  svg.selectAll<SVGGElement, Bucket[]>("g.year").data(years).join("g").attr("class", "year").each(function (list, k) {
    const gap = list.length > 100 ? 0 : 1;
    d3.select(this).selectAll<SVGGElement, d3.Series<Bucket, SourceId>>("g.layer").data(layers[k], (s) => s.key).join("g")
      .attr("class", "layer").attr("fill", (s) => colour(s.key))
      .selectAll<SVGRectElement, d3.SeriesPoint<Bucket>>("rect").data((s) => s).join("rect")
      .attr("x", (p) => x(k, p.data.from)).attr("width", (p) => Math.max(0.5, x(k, p.data.to) - x(k, p.data.from) - gap))
      .attr("y", (p) => y(p[1])).attr("height", (p) => Math.abs(y(p[0]) - y(p[1])));
  });

  svg.selectAll("g.months").data(years).join("g").attr("class", "months tick").each(function (list, k) {
    d3.select(this).selectAll("text").data(monthTicks(WINDOWS[k].first, days[k])).join("text")
      .attr("x", (t) => x(k, t.at + 15)).attr("y", bottom + 18).attr("text-anchor", "middle").text((t) => t.text);
  });
  svg.selectAll("text.head").data(WINDOWS).join("text").attr("class", "head value")
    .attr("x", (_, k) => x0[k]).attr("y", 12)
    .text((w) => `${w.id === "before" ? "Before" : "After"}: ${span(w.first, w.last)}`);
  const mid = left + width + GAP / 2;
  svg.selectAll("line.exit").data([mid]).join("line").attr("class", "exit zero").attr("x1", mid).attr("x2", mid).attr("y1", 2).attr("y2", bottom);
  svg.selectAll("line.zero-top").data([0]).join("line").attr("class", "zero-top zero").attr("x1", left).attr("x2", right).attr("y1", y(0)).attr("y2", y(0));

  // Hover: the pointed interval and the one at the same time of year on the other side, in one table.
  const marks = svg.selectAll<SVGGElement, null>("g.marks").data([null]).join("g").attr("class", "marks");
  const hide = () => { marks.selectAll("*").remove(); ui.tip(null); };
  svg.on("pointermove", (e: PointerEvent) => {
    const [px, py] = d3.pointer(e);
    const k = px < mid ? 0 : 1;
    const day = ((px - x0[k]) / width) * days[k];
    const i = years[k].findIndex((b) => day >= b.from && day < b.to);
    if (i < 0 || py < top || py > bottom) return hide();
    const pair = years.map((list) => list[Math.min(i, list.length - 1)]);
    marks.selectAll("rect").data(pair).join("rect").attr("fill", "none").attr("stroke", "var(--strong)")
      .attr("x", (b, j) => x(j, b.from) - 0.5).attr("width", (b, j) => x(j, b.to) - x(j, b.from))
      .attr("y", top).attr("height", bottom - top).attr("pointer-events", "none");
    const [b, a] = pair;
    ui.tip([
      ["GWh/day", span(b.first, b.last), span(a.first, a.last), "Change"],
      ...[...shown].reverse().concat("load").map((id) => {
        const v = b.values[id], w = a.values[id];
        return [label(id), level(v), level(w), v === null || w === null ? "–" : signed(w - v)];
      }),
    ], e);
  }).on("pointerleave", hide);
  svg.selectAll<SVGGElement, d3.Series<Bucket, SourceId>>("g.layer").style("cursor", "pointer").on("click", (_, s) => ui.select(s.key));
  marks.raise();
}
