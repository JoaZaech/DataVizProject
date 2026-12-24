// Generation by source, stacked, with demand over it. The space between the two is what German plants did not cover,
// or produced beyond use. Below it: the day-ahead price here and next door, on the same time steps.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK, VARS } from "../../../shared";
import { SOURCES, type Course, type Step } from "../model/analysis.ts";
import type { Svg } from "./parts.ts";

const SOURCE = {
  renewables: VARS.renewables, coal: VARS.coal, gas: VARS.gas, nuclear: VARS.nuclear, other: { label: "Other", color: INK.other },
};
const whole = (v: number, daily: boolean) => v.toLocaleString("en-US", { maximumFractionDigits: daily ? 0 : 1, minimumFractionDigits: daily ? 0 : 1 });

function frame(svg: Svg, box: PanelBox, data: Course) {
  const left = 46, right = box.width - 4;
  const step = (d: Date) => (data.daily ? d3.utcDay.offset(d, 1) : d3.utcMonth.offset(d, 1));
  const span = [data.steps[0].date, step(data.steps[data.steps.length - 1].date)];
  const x = d3.scaleUtc(span, [left, right]);
  const wide = (d: Step) => x(step(d.date)) - x(d.date);
  const dates = (top: number, bottom: number) => {
    const ticks = x.ticks(Math.max(2, Math.floor((right - left) / 80))).filter((d) => d < span[1]);
    const format = data.daily ? d3.utcFormat("%-d %b") : data.steps.length > 18 ? d3.utcFormat("%b %y") : d3.utcFormat("%b");
    svg.selectAll<SVGTextElement, Date>("text.date").data(ticks).join("text").attr("class", "tick date").attr("text-anchor", "middle")
      .attr("x", (d) => x(d) + (data.daily ? 0 : wide(data.steps[0]) / 2)).attr("y", bottom + 16).text(format);
    return [top, bottom];
  };
  return { left, right, x, wide, dates };
}

const tipName = (d: Step, daily: boolean) => d3.utcFormat(daily ? "%-d %b %Y" : "%b %Y")(d.date);

/** A transparent column per step that shows its figures. */
function hover(svg: Svg, data: Course, x: (d: Date) => number, wide: (d: Step) => number, top: number, height: number, ui: Ui, rows: (d: Step) => string[][]) {
  svg.selectAll<SVGRectElement, Step>("rect.hit").data(data.steps, (d) => d.id).join("rect").attr("class", "hit").attr("fill", "transparent")
    .attr("x", (d) => x(d.date)).attr("width", wide).attr("y", top).attr("height", height)
    .on("pointermove", (e: PointerEvent, d) => ui.tip(rows(d), e))
    .on("pointerleave", () => ui.tip(null))
    .raise();
}

export function drawSupply(box: PanelBox, data: Course, ui: Ui) {
  const unit = data.daily ? "GWh per day" : "TWh per month";
  const svg = svgIn(box, `Generation by source and demand, ${unit}`);
  const key = [...SOURCES.map((s) => SOURCE[s]), { label: "Demand", color: INK.average }, { label: "Demand above generation", color: VARS.imports.color }, { label: "Generation above demand", color: VARS.exports.color }];
  const item = svg.selectAll<SVGGElement, (typeof key)[number]>("g.key").data(key, (d) => d.label).join((enter) => {
    const g = enter.append("g").attr("class", "key");
    g.append("rect").attr("width", 9).attr("y", 3);
    g.append("text").attr("class", "tick").attr("x", 13).attr("y", 11);
    return g;
  });
  item.select("rect").attr("height", (d) => (d.label === "Demand" ? 2 : 9)).attr("y", (d) => (d.label === "Demand" ? 6 : 3)).attr("fill", (d) => d.color);
  item.select("text").text((d) => d.label);
  let at = 0, line = 0;
  item.attr("transform", function () {
    const width = this.getBBox().width + 14;
    if (at + width > box.width && at) { at = 0; line++; }
    const here = `translate(${at},${line * 14 - (line ? 2 : 0)})`;
    at += width;
    return here;
  });
  const top = 28 + line * 14, bottom = box.height - 22;

  const { left, right, x, wide, dates } = frame(svg, box, data);
  const y = ui.axis(svg, { id: "supply", side: "left", base: [0, d3.max(data.steps, (d) => Math.max(d.demand, d.generation))!], range: [bottom, top], cross: [left, right], zero: true });
  dates(top, bottom);

  const stack = d3.stack<Step>().keys(SOURCES)(data.steps);
  const gapless = (d: Step) => Math.max(1, wide(d) - (data.daily ? 0.5 : 2));
  svg.selectAll<SVGGElement, (typeof stack)[number]>("g.source").data(stack, (s) => s.key).join("g").attr("class", "source")
    .attr("fill", (s) => SOURCE[s.key as keyof typeof SOURCE].color)
    .selectAll("rect").data((s) => s, (d: any) => d.data.id).join("rect")
    .attr("x", (d) => x(d.data.date)).attr("width", (d) => gapless(d.data))
    .attr("y", (d) => y(d[1])).attr("height", (d) => Math.max(0, y(d[0]) - y(d[1])));

  // Between the top of the stack and demand: orange where demand is higher, navy where generation is.
  svg.selectAll<SVGRectElement, Step>("rect.miss").data(data.steps, (d) => d.id).join("rect").attr("class", "miss")
    .attr("x", (d) => x(d.date)).attr("width", gapless)
    .attr("y", (d) => y(Math.max(d.demand, d.generation))).attr("height", (d) => Math.abs(y(d.demand) - y(d.generation)))
    .attr("fill", (d) => (d.demand > d.generation ? VARS.imports.color : VARS.exports.color)).attr("fill-opacity", 0.55);
  svg.selectAll<SVGLineElement, Step>("line.demand").data(data.steps, (d) => d.id).join("line").attr("class", "demand")
    .attr("x1", (d) => x(d.date)).attr("x2", (d) => x(d.date) + gapless(d)).attr("y1", (d) => y(d.demand)).attr("y2", (d) => y(d.demand));

  hover(svg, data, x, wide, top, bottom - top, ui, (d) => [
    [tipName(d, data.daily), data.daily ? "GWh" : "TWh"],
    ...SOURCES.map((s) => [SOURCE[s].label, whole(d[s], data.daily)]),
    ["Generation", whole(d.generation, data.daily)],
    ["Demand", whole(d.demand, data.daily)],
  ]);
}

export function drawPrice(box: PanelBox, data: Course, ui: Ui) {
  const svg = svgIn(box, "Day-ahead price in Germany and the neighbours' average, euros per MWh");
  const top = 26, bottom = box.height - 22;
  const { left, right, x, wide, dates } = frame(svg, box, data);
  const lines = [
    { label: "Germany", color: INK.average, dash: null, value: (d: Step) => d.priceDE },
    { label: "Neighbours' average", color: INK.day, dash: "5 3", value: (d: Step) => d.priceNb },
  ];
  const all = data.steps.flatMap((d) => lines.flatMap((l) => l.value(d) ?? []));
  const y = ui.axis(svg, { id: "price", side: "left", base: [Math.min(0, d3.min(all) ?? 0), Math.max(0, d3.max(all) ?? 0)], range: [bottom, top], cross: [left, right], zero: true });
  dates(top, bottom);
  const mid = (d: Step) => x(d.date) + wide(d) / 2;
  svg.selectAll<SVGPathElement, (typeof lines)[number]>("path.line").data(lines, (l) => l.label).join("path").attr("class", "line")
    .attr("stroke", (l) => l.color).attr("stroke-dasharray", (l) => l.dash)
    .attr("d", (l) => d3.line<Step>().defined((d) => l.value(d) !== null).x(mid).y((d) => y(l.value(d)!))(data.steps));
  // a single month has no line: mark its points
  const single = data.steps.length === 1 ? lines : [];
  svg.selectAll<SVGCircleElement, (typeof lines)[number]>("circle.one").data(single, (l) => l.label).join("circle").attr("class", "one")
    .attr("r", 4).attr("cx", () => mid(data.steps[0])).attr("cy", (l) => y(l.value(data.steps[0])!)).attr("fill", (l) => l.color);
  svg.selectAll<SVGTextElement, (typeof lines)[number]>("text.name").data(lines, (l) => l.label).join("text").attr("class", "name tick")
    .attr("x", (_, i) => left + i * 72).attr("y", 11).style("fill", (l) => l.color).text((l, i) => (i ? `┄ ${l.label}` : `— ${l.label}`));
  const euro = (v: number | null) => (v === null ? "–" : `€${Math.round(v)}`);
  hover(svg, data, x, wide, top, bottom - top, ui, (d) => [[tipName(d, data.daily), "per MWh"], ...lines.map((l) => [l.label, euro(l.value(d))])]);
}
