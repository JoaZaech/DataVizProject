// The chosen months step by step: the balance, and under it wind power, which moves most closely with it.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import type { Grain, Step } from "../model/analysis.ts";
import { side } from "./parts.ts";
import { whole } from "./sources.ts";
import { VARS } from "../../../shared";

export function drawDetail(box: PanelBox, grain: Grain, steps: Step[], ui: Ui) {
  const svg = svgIn(box, "Net balance and wind power over the chosen months");
  const left = 56, right = box.width - 4, bottom = box.height - 22;
  const unit = { Day: d3.utcDay, Week: d3.utcMonday, Month: d3.utcMonth }[grain];
  const end = unit.offset(steps[steps.length - 1].date, 1);
  const x = d3.scaleUtc([steps[0].date, end], [left, right]);
  const wide = (d: Step) => Math.max(1, x(unit.offset(d.date, 1)) - x(d.date) - 1);
  const mid = (d: Step) => x(d.date) + wide(d) / 2;
  const split = bottom * 0.55;

  const nets = steps.map((d) => d.net ?? 0);
  const net = ui.axis(svg, { id: "detail-net", side: "left", base: [Math.min(0, d3.min(nets)!), Math.max(0, d3.max(nets)!)], range: [split - 8, 22], cross: [left, right], zero: true, ticks: 4 });
  const wind = ui.axis(svg, { id: "detail-wind", side: "left", base: [0, d3.max(steps, (d) => Math.max(d.wind, d.usual.wind))!], range: [bottom, split + 24], cross: [left, right], zero: true, ticks: 4 });
  const titles = [["Exports (up) and imports (down), GWh a day", 12], ["Wind power made in Germany, GWh a day", split + 14]] as const;
  svg.selectAll<SVGTextElement, (typeof titles)[number]>("text.stratum").data(titles).join("text").attr("class", "value stratum")
    .attr("x", left).attr("y", (t) => t[1]).text((t) => t[0]);
  svg.selectAll<SVGRectElement, Step>("rect.net").data(steps, (d) => String(+d.date)).join("rect").attr("class", "net")
    .attr("x", (d) => x(d.date)).attr("width", wide)
    .attr("y", (d) => net(Math.max(0, d.net ?? 0))).attr("height", (d) => Math.abs(net(d.net ?? 0) - net(0))).attr("fill", (d) => side(d.net ?? 0));
  svg.selectAll<SVGRectElement, Step>("rect.wind").data(steps, (d) => String(+d.date)).join("rect").attr("class", "wind")
    .attr("x", (d) => x(d.date)).attr("width", wide).attr("y", (d) => wind(d.wind)).attr("height", (d) => wind(0) - wind(d.wind)).attr("fill", VARS.wind.color);
  svg.selectAll("path.usual").data([steps]).join("path").attr("class", "usual").attr("d", d3.line<Step>().x(mid).y((d) => wind(d.usual.wind)));
  svg.selectAll<SVGTextElement, number>("text.key").data([0]).join("text").attr("class", "tick key").attr("text-anchor", "end")
    .attr("x", right).attr("y", split + 14).text("┄ usual wind");

  const format = d3.utcFormat(grain === "Month" || (grain === "Week" && steps.length > 56) ? "%b %y" : grain === "Week" ? "%b" : "%-d %b");
  const ticks = x.ticks(Math.max(2, Math.floor((right - left) / 80))).filter((d) => d < end);
  svg.selectAll<SVGTextElement, Date>("text.date").data(ticks).join("text").attr("class", "tick date").attr("text-anchor", "middle")
    .attr("x", (d) => x(d)).attr("y", bottom + 16).text(format);

  const cursor = svg.selectAll<SVGLineElement, null>("line.cursor").data([null]).join("line").attr("class", "cursor").attr("y1", 20).attr("y2", bottom).style("display", "none");
  const day = d3.utcFormat(grain === "Month" ? "%b %Y" : "%-d %b %Y");
  svg.selectAll<SVGRectElement, null>("rect.over").data([null]).join("rect").attr("class", "over")
    .attr("x", left).attr("y", 0).attr("width", right - left).attr("height", bottom).attr("fill", "transparent").raise()
    .on("pointermove", (e: PointerEvent) => {
      const at = x.invert(d3.pointer(e, svg.node())[0]);
      const d = steps[Math.max(0, d3.bisector((s: Step) => s.date).right(steps, at) - 1)];
      cursor.style("display", null).attr("x1", mid(d)).attr("x2", mid(d));
      ui.tip([
        [grain === "Week" ? `Week of ${day(d.date)}` : day(d.date), "GWh a day"],
        [(d.net ?? 0) < 0 ? "Imported" : "Exported", whole(Math.abs(d.net ?? 0))],
        ["Wind", whole(d.wind)],
        ["Usual wind", whole(d.usual.wind)],
      ], e);
    })
    .on("pointerleave", () => { cursor.style("display", "none"); ui.tip(null); });
}
