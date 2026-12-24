// The chosen months step by step: the balance above the two things that move most with it, on one time axis.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import type { Grain, Step } from "../model/analysis.ts";
import { side } from "./parts.ts";

const whole = (v: number) => Math.round(v).toLocaleString("en-US").replace("-", "−");
const STRATA = [
  { key: "net", title: "Net balance, GWh a day", usual: false },
  { key: "residual", title: "Demand left after wind + solar, GWh a day", usual: true },
  { key: "gap", title: "German price minus neighbours’, €/MWh", usual: true },
] as const;

export function drawDetail(box: PanelBox, grain: Grain, steps: Step[], ui: Ui) {
  const svg = svgIn(box, "Net balance, demand left after wind and solar, and price difference over the chosen months");
  const left = 46, right = box.width - 4, bottom = box.height - 22;
  const unit = { Day: d3.utcDay, Week: d3.utcWeek, Month: d3.utcMonth }[grain];
  const end = unit.offset(steps[steps.length - 1].date, 1);
  const x = d3.scaleUtc([steps[0].date, end], [left, right]);
  const wide = (d: Step) => Math.max(1, x(unit.offset(d.date, 1)) - x(d.date) - 1);
  const mid = (d: Step) => x(d.date) + wide(d) / 2;
  const each = bottom / STRATA.length;

  STRATA.forEach(({ key, title, usual }, i) => {
    const values = steps.flatMap((d) => [d[key], usual ? d.usual[key] : null].filter((v): v is number => v !== null));
    const y = ui.axis(svg, { id: `detail-${key}`, side: "left", base: [Math.min(0, d3.min(values) ?? 0), Math.max(0, d3.max(values) ?? 0)], range: [(i + 1) * each - 8, i * each + 24], cross: [left, right], zero: true, ticks: 4 });
    svg.selectAll<SVGTextElement, string>(`text.stratum.${key}`).data([title]).join("text").attr("class", `stratum ${key}`)
      .attr("x", left).attr("y", i * each + 14).text((t) => t);
    // balance and price difference are columns from zero; the leftover demand is a level, so a line
    const bars = key === "residual" ? [] : steps;
    svg.selectAll<SVGRectElement, Step>(`rect.${key}`).data(bars, (d) => String(+d.date)).join("rect").attr("class", key)
      .attr("x", (d) => x(d.date)).attr("width", wide)
      .attr("y", (d) => y(Math.max(0, d[key] ?? 0))).attr("height", (d) => Math.abs(y(d[key] ?? 0) - y(0)))
      .attr("fill", (d) => (key === "net" ? side(d.net ?? 0) : INK.other));
    const lines = [
      ...(key === "residual" ? [{ id: "value", of: (d: Step) => d.residual as number | null }] : []),
      ...(usual ? [{ id: "usual", of: (d: Step) => d.usual[key] }] : []),
    ];
    svg.selectAll<SVGPathElement, (typeof lines)[number]>(`path.${key}`).data(lines, (l) => l.id).join("path").attr("class", (l) => `${key} ${l.id}`)
      .attr("d", (l) => d3.line<Step>().defined((d) => l.of(d) !== null).x(mid).y((d) => y(l.of(d)!))(steps));
  });

  const format = d3.utcFormat(grain === "Month" ? "%b %y" : grain === "Week" && steps.length > 56 ? "%b %y" : grain === "Week" ? "%b" : "%-d %b");
  const ticks = x.ticks(Math.max(2, Math.floor((right - left) / 80))).filter((d) => d < end);
  svg.selectAll<SVGTextElement, Date>("text.date").data(ticks).join("text").attr("class", "tick date").attr("text-anchor", "middle")
    .attr("x", (d) => x(d)).attr("y", bottom + 16).text(format);
  svg.selectAll<SVGTextElement, number>("text.key").data([0]).join("text").attr("class", "tick key").attr("text-anchor", "end")
    .attr("x", right).attr("y", each + 14).text("┄ usual");

  const cursor = svg.selectAll<SVGLineElement, null>("line.cursor").data([null]).join("line").attr("class", "cursor").attr("y1", 20).attr("y2", bottom).style("display", "none");
  const day = d3.utcFormat(grain === "Month" ? "%b %Y" : "%-d %b %Y");
  svg.selectAll<SVGRectElement, null>("rect.over").data([null]).join("rect").attr("class", "over")
    .attr("x", left).attr("y", 0).attr("width", right - left).attr("height", bottom).attr("fill", "transparent").raise()
    .on("pointermove", (e: PointerEvent) => {
      const at = x.invert(d3.pointer(e, svg.node())[0]);
      const d = steps[Math.max(0, d3.bisector((s: Step) => s.date).right(steps, at) - 1)];
      cursor.style("display", null).attr("x1", mid(d)).attr("x2", mid(d));
      const value = (v: number | null) => (v === null ? "–" : whole(v));
      ui.tip([
        [grain === "Week" ? `Week of ${day(d.date)}` : day(d.date), "This", "Usual"],
        ["Net balance, GWh a day", value(d.net), value(d.usual.net)],
        ["Demand, GWh a day", value(d.demand), value(d.usual.demand)],
        ["Wind, GWh a day", value(d.wind), value(d.usual.wind)],
        ["Solar, GWh a day", value(d.solar), value(d.usual.solar)],
        ["Price minus neighbours’, €/MWh", value(d.gap), value(d.usual.gap)],
      ], e);
    })
    .on("pointerleave", () => { cursor.style("display", "none"); ui.tip(null); });
}
