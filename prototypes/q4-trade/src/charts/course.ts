// How it happened: what Germany used and what it made, the gap between them, and under it what was traded.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { made, type Grain, type Step } from "../model/analysis.ts";
import { side, textWidth } from "./parts.ts";
import { whole } from "./sources.ts";

export function drawCourse(box: PanelBox, grain: Grain, steps: Step[], ui: Ui) {
  const svg = svgIn(box, "Electricity used and made in Germany, and what was traded");
  const left = 56, right = box.width - 4, bottom = box.height - 22;
  const unit = { Day: d3.utcDay, Week: d3.utcMonday, Month: d3.utcMonth }[grain];
  const end = unit.offset(steps[steps.length - 1].date, 1);
  const x = d3.scaleUtc([steps[0].date, end], [left, right]);
  const span = (d: Step) => x(unit.offset(d.date, 1)) - x(d.date);
  const wide = (d: Step) => Math.max(1, span(d) - 1);
  const mid = (d: Step) => x(d.date) + wide(d) / 2;

  // the key wraps under the first title on a narrow panel
  const items = [
    { name: "Used in Germany", kind: "used" }, { name: "Made in Germany", kind: "made" },
    { name: "Made more than used", kind: "over" }, { name: "Used more than made", kind: "under" },
  ];
  let at = 0, line = 0;
  const places = items.map((d) => {
    const width = textWidth(svg, d.name, "tick") + 22;
    if (at && left + at + width > right) { at = 0; line++; }
    const place = { ...d, x: left + at, y: 24 + line * 16 };
    at += width + 16;
    return place;
  });
  const key = svg.selectAll<SVGGElement, (typeof places)[number]>("g.key").data(places, (d) => d.kind).join((enter) => {
    const g = enter.append("g").attr("class", "key");
    g.append("rect");
    g.append("text").attr("class", "tick").attr("x", 20).attr("y", 10);
    return g;
  }).attr("transform", (d) => `translate(${d.x},${d.y})`);
  const solid = (kind: string) => kind === "over" || kind === "under";
  key.select("rect").attr("width", 16).attr("height", (d) => (solid(d.kind) ? 11 : 3)).attr("y", (d) => (solid(d.kind) ? 1 : 5))
    .attr("fill", (d) => ({ used: INK.average, made: INK.other, over: side(1), under: side(-1) })[d.kind]!)
    .attr("fill-opacity", (d) => (solid(d.kind) ? 0.35 : 1));
  key.select("text").text((d) => d.name);

  const top = 24 + (line + 1) * 16 + 6, split = bottom * 0.64;
  const values = steps.flatMap((d) => [d.demand, made(d)]);
  const power = ui.axis(svg, { id: "course-power", side: "left", base: [d3.min(values)! * 0.95, d3.max(values)!], range: [split - 10, top], cross: [left, right], ticks: 4 });
  const nets = steps.map((d) => d.net ?? 0);
  const net = ui.axis(svg, { id: "course-net", side: "left", base: [Math.min(0, d3.min(nets)!), Math.max(0, d3.max(nets)!)], range: [bottom, split + 28], cross: [left, right], zero: true, ticks: 4 });
  const titles = [["Electricity used and made in Germany, GWh a day", 14], ["The difference is traded: exports (up) and imports (down)", split + 18]] as const;
  svg.selectAll<SVGTextElement, (typeof titles)[number]>("text.stratum").data(titles).join("text").attr("class", "value stratum")
    .attr("x", left).attr("y", (t) => t[1]).text((t) => t[0]);

  svg.selectAll<SVGRectElement, Step>("rect.gap").data(steps, (d) => String(+d.date)).join("rect").attr("class", "gap")
    .attr("x", (d) => x(d.date)).attr("width", span)
    .attr("y", (d) => power(Math.max(d.demand, made(d)))).attr("height", (d) => Math.abs(power(d.demand) - power(made(d))))
    .attr("fill", (d) => side(made(d) - d.demand));
  const step = (value: (d: Step) => number) => d3.line<Step>().x((d) => x(d.date)).y((d) => power(value(d))).curve(d3.curveStepAfter)(
    [...steps, { ...steps[steps.length - 1], date: end }]);
  svg.selectAll("path.made").data([steps]).join("path").attr("class", "made").attr("d", step(made));
  svg.selectAll("path.used").data([steps]).join("path").attr("class", "used").attr("d", step((d) => d.demand));
  svg.selectAll<SVGRectElement, Step>("rect.net").data(steps, (d) => String(+d.date)).join("rect").attr("class", "net")
    .attr("x", (d) => x(d.date)).attr("width", wide)
    .attr("y", (d) => net(Math.max(0, d.net ?? 0))).attr("height", (d) => Math.abs(net(d.net ?? 0) - net(0))).attr("fill", (d) => side(d.net ?? 0));

  const format = d3.utcFormat(grain === "Month" ? "%b %y" : "%-d %b");
  const fits = Math.max(2, Math.floor((right - left) / 80));
  const ticks = (grain === "Month" ? steps.map((s) => s.date).filter((_, i) => i % Math.ceil(steps.length / fits) === 0) : x.ticks(fits)).filter((d) => d < end);
  const under = (d: Date) => (grain === "Month" ? (x(d) + x(unit.offset(d, 1))) / 2 : x(d));
  svg.selectAll<SVGTextElement, Date>("text.date").data(ticks).join("text").attr("class", "tick date").attr("text-anchor", "middle")
    .attr("x", under).attr("y", bottom + 16).text(format);

  const cursor = svg.selectAll<SVGLineElement, null>("line.cursor").data([null]).join("line").attr("class", "cursor").attr("y1", top).attr("y2", bottom).style("display", "none");
  const day = d3.utcFormat(grain === "Month" ? "%b %Y" : "%-d %b %Y");
  svg.selectAll<SVGRectElement, null>("rect.over").data([null]).join("rect").attr("class", "over")
    .attr("x", left).attr("y", 0).attr("width", right - left).attr("height", bottom).attr("fill", "transparent").raise()
    .on("pointermove", (e: PointerEvent) => {
      const at = x.invert(d3.pointer(e, svg.node())[0]);
      const d = steps[Math.max(0, d3.bisector((s: Step) => s.date).right(steps, at) - 1)];
      cursor.style("display", null).attr("x1", mid(d)).attr("x2", mid(d));
      ui.tip([
        [grain === "Week" ? `Week of ${day(d.date)}` : day(d.date), "GWh a day"],
        ["Used", whole(d.demand)],
        ["Made", whole(made(d))],
        [(d.net ?? 0) < 0 ? "Imported" : "Exported", whole(Math.abs(d.net ?? 0))],
      ], e);
    })
    .on("pointerleave", () => { cursor.style("display", "none"); ui.tip(null); });
}
