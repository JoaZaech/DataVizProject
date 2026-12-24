// The monthly course of trade, price, and generation with demand on one time axis. Drag to choose the months.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK, VARS } from "../../../shared";
import { withZero } from "../model/q4.ts";
import type { MonthFigures, Range } from "../model/why.ts";
import { signed, twh } from "./format.ts";
import { side, type Svg } from "./parts.ts";

interface Line { name: string; color: string; value: (d: MonthFigures) => number | null }
const PRICE: Line[] = [
  { name: "Germany", color: INK.average, value: (d) => d.priceDE },
  { name: "Neighbours", color: INK.day, value: (d) => d.priceNb },
];
const SUPPLY: Line[] = [
  { name: "Demand", color: INK.average, value: (d) => d.demand },
  { name: "Renewables", color: VARS.renewables.color, value: (d) => d.renewables },
  { name: "Coal", color: VARS.coal.color, value: (d) => d.coal },
  { name: "Gas", color: VARS.gas.color, value: (d) => d.gas },
  { name: "Nuclear", color: VARS.nuclear.color, value: (d) => d.nuclear },
];
const monthName = d3.utcFormat("%b %Y");
const date = (id: string) => new Date(`${id}-01`);
const next = (id: string) => d3.utcMonth.offset(date(id), 1);

export function drawCourse(box: PanelBox, months: MonthFigures[], selected: Range, compared: Range | null, ui: Ui, choose: (range: Range) => void) {
  const svg = svgIn(box, "Net balance, day-ahead price, generation and demand by month");
  const left = 46, right = box.width - 82, top = 16, bottom = box.height - 22;
  const height = bottom - top;
  // three strata: top edge and height of each, under its own heading
  const strata = [[top + 4, height * 0.26], [top + height * 0.26 + 30, height * 0.24], [top + height * 0.5 + 56, height * 0.5 - 56]];
  const x = ui.axis(svg, { id: "why-x", side: "bottom", time: true, base: [+date(months[0].id), +next(months[months.length - 1].id)], range: [left, right], cross: [top, bottom] });
  const at = (id: string) => x(+date(id));
  const after = (id: string) => x(+next(id));
  const mid = (d: MonthFigures) => (at(d.id) + after(d.id)) / 2;

  const shade = svg.selectAll<SVGGElement, null>("g.shade").data([null]).join((enter) => enter.insert("g", ":first-child").attr("class", "shade"));
  // a selection of everything is shown by the button and the pickers, not by shading the whole plot
  const whole = selected[0] === months[0].id && selected[1] === months[months.length - 1].id;
  const spans = [...(whole ? [] : [{ kind: "Selected", range: selected }]), ...(compared ? [{ kind: "Compared", range: compared }] : [])];
  const span = shade.selectAll<SVGGElement, (typeof spans)[number]>("g.span").data(spans, (d) => d.kind).join((enter) => {
    const g = enter.append("g").attr("class", (d) => `span ${d.kind.toLowerCase()}`);
    g.append("rect");
    g.append("text").attr("class", "tick").attr("text-anchor", "middle");
    return g;
  });
  span.select("rect").attr("x", (d) => at(d.range[0])).attr("y", top).attr("height", height).attr("width", (d) => after(d.range[1]) - at(d.range[0]));
  span.select("text").attr("x", (d) => (at(d.range[0]) + after(d.range[1])) / 2).attr("y", 11).text((d) => d.kind);

  const heading = ["Net balance, TWh per month", "Day-ahead price, €/MWh", "Generation and demand, TWh per month"];
  svg.selectAll<SVGTextElement, string>("text.stratum").data(heading).join("text").attr("class", "stratum")
    .attr("x", left + 4).attr("y", (_, i) => strata[i][0] - 2).text((d) => d);

  const scale = (i: number, id: string, domain: [number, number]) =>
    ui.axis(svg, { id, side: "left", base: domain, range: [strata[i][0] + strata[i][1], strata[i][0] + 6], cross: [left, right], zero: true, ticks: 4 });
  const net = scale(0, "why-net", withZero(months.map((d) => d.net)));
  const price = scale(1, "why-price", withZero(months.flatMap((d) => PRICE.map((l) => l.value(d)))));
  const supply = scale(2, "why-supply", withZero(months.flatMap((d) => SUPPLY.map((l) => l.value(d)))));

  svg.selectAll<SVGRectElement, MonthFigures>("rect.net").data(months, (d) => d.id).join("rect").attr("class", "net")
    .attr("x", (d) => at(d.id) + 1).attr("width", (d) => Math.max(1, after(d.id) - at(d.id) - 2))
    .attr("y", (d) => net(Math.max(0, d.net ?? 0))).attr("height", (d) => Math.abs(net(d.net ?? 0) - net(0)))
    .attr("fill", (d) => side(d.net ?? 0));

  const lines = (cls: string, list: Line[], y: (v: number) => number) => drawLines(svg, cls, list, months, mid, y, right);
  lines("price", PRICE, price);
  lines("supply", SUPPLY, supply);

  // Year names select their year.
  const [first, last] = d3.extent(months, (d) => d.year) as [number, number];
  const year = svg.selectAll<SVGRectElement, number>("rect.pick").data(d3.range(first, last + 1), String).join("rect")
    .attr("class", "pick").attr("fill", "transparent").attr("tabindex", 0).attr("role", "button").attr("aria-label", (d) => `Select ${d}`);
  year.attr("x", (d) => at(`${d}-01`)).attr("width", (d) => after(`${d}-12`) - at(`${d}-01`)).attr("y", bottom + 2).attr("height", box.height - bottom - 2)
    .on("click", (_, d) => choose([`${d}-01`, `${d}-12`]))
    .on("keydown", (e: KeyboardEvent, d) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      choose([`${d}-01`, `${d}-12`]);
    });

  // Over the plot: hover reads one month across all three, a drag chooses months, a click one month.
  const cursor = svg.selectAll<SVGLineElement, null>("line.cursor").data([null]).join("line").attr("class", "cursor").attr("y1", top).attr("y2", bottom).style("display", "none");
  const drag = svg.selectAll<SVGRectElement, null>("rect.drag").data([null]).join("rect").attr("class", "drag").attr("y", top).attr("height", height).attr("width", 0);
  const over = svg.selectAll<SVGRectElement, null>("rect.over").data([null]).join("rect").attr("class", "over")
    .attr("x", left).attr("y", top).attr("width", right - left).attr("height", height).attr("fill", "transparent");
  const under = (e: PointerEvent) => {
    const px = d3.pointer(e, svg.node())[0];
    return months[Math.max(0, Math.min(months.length - 1, d3.bisector((d: MonthFigures) => at(d.id)).right(months, px) - 1))];
  };
  let from: MonthFigures | null = null;
  const ends = (to: MonthFigures): Range => [from!.id, to.id].sort() as Range;
  over.on("pointerdown", (e: PointerEvent) => {
    e.preventDefault();
    from = under(e);
    over.node()!.setPointerCapture(e.pointerId);
  }).on("pointermove", (e: PointerEvent) => {
    const d = under(e);
    cursor.style("display", null).attr("x1", mid(d)).attr("x2", mid(d));
    if (from) {
      const [a, b] = ends(d);
      drag.attr("x", at(a)).attr("width", after(b) - at(a));
    }
    ui.tip([
      ["Month", monthName(date(d.id))],
      ["Net balance, TWh", d.net === null ? "–" : signed(d.net)],
      ...PRICE.map((l) => [`Price ${l.name}, €/MWh`, l.value(d) === null ? "–" : Math.round(l.value(d)!).toLocaleString("en-US")]),
      ...SUPPLY.map((l) => [`${l.name}, TWh`, twh(l.value(d)!)]),
    ], e);
  }).on("pointerup", (e: PointerEvent) => {
    if (!from) return;
    const range = ends(under(e));
    from = null;
    drag.attr("width", 0);
    choose(range);
  }).on("pointercancel", () => { from = null; drag.attr("width", 0); })
    .on("pointerleave", () => { cursor.style("display", "none"); ui.tip(null); });
}

/** Lines named at their right end; names that would touch are pushed apart. */
function drawLines(svg: Svg, cls: string, list: Line[], months: MonthFigures[], mid: (d: MonthFigures) => number, y: (v: number) => number, right: number) {
  svg.selectAll<SVGPathElement, Line>(`path.${cls}`).data(list, (l) => l.name).join("path").attr("class", `line ${cls}`)
    .attr("stroke", (l) => l.color)
    .attr("d", (l) => d3.line<MonthFigures>().defined((d) => l.value(d) !== null).x(mid).y((d) => y(l.value(d)!))(months));
  const ends = list.map((l) => ({ ...l, at: y(l.value(months[months.length - 1]) ?? 0) })).sort((a, b) => a.at - b.at);
  ends.forEach((e, i) => { if (i) e.at = Math.max(e.at, ends[i - 1].at + 13); });
  svg.selectAll<SVGTextElement, (typeof ends)[number]>(`text.${cls}`).data(ends, (l) => l.name).join("text").attr("class", `tick end ${cls}`)
    .attr("x", right + 6).attr("y", (l) => l.at).attr("dy", ".35em").style("fill", (l) => l.color).text((l) => l.name);
}
