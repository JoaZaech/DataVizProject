// The overview: the monthly price, its dearest days and what supply and demand alone would have given; the line the
// reader drags; and the stretches of months above it.
import * as d3 from "d3";
import { plot, svgIn, type PanelBox, type State, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { breakdown, daysIn, monthKey, type Analysis, type Stretch } from "../model/q2";
import { LEFT, RIGHT, amount, euro, layer, monthName, yearAxis, type Cursor, type XY } from "./common";

type Crisis = { all: Stretch[]; main: null | (Stretch & { months: number; price: number; above: number }) };

export function drawPrice(box: PanelBox, a: Analysis, state: State, ui: Ui, cursor: Cursor, crisis: Crisis) {
  const svg = svgIn(box, "Day-ahead price per month in €/MWh, with a movable line and the stretches above it");
  const left = LEFT, right = box.width - RIGHT, top = 34, bottom = box.height - 22;
  const shown = { month: !state.hidden.has("priceMonth"), high: !state.hidden.has("priceHigh"), system: !state.hidden.has("system") };
  const system = a.months.map((m) => {
    const b = breakdown(daysIn(a.rows, { first: m, last: m }), a.before, a.beta);
    return b.to - b.steps[3].euro; // without what these three don't explain
  });
  const values = a.months.flatMap((m) => [...(shown.month ? [m.price] : []), ...(shown.high ? [m.high.value] : [])]);
  const y = ui.axis(svg, { id: "price", side: "left", base: d3.extent([0, ...values]) as [number, number], range: [bottom, top], cross: [left, right], zero: true, ticks: 6 });
  const x = yearAxis(ui, svg, "date", [a.rows[0].t, a.rows[a.rows.length - 1].t], [left, right], [top, bottom]);
  const from = (s: Stretch) => x(s.first.t - (s.first.end - s.first.t)), to = (s: Stretch) => x(s.last.end);

  // every stretch above the line gets a bracket; the one with the dearest month is named
  const frame = layer(svg, "crisis");
  frame.selectAll("path").data(crisis.all).join("path")
    .attr("d", (s) => `M${from(s)},${bottom}V${top - 8}H${to(s)}V${bottom}`).style("fill", "none")
    .style("stroke", "var(--strong)").style("stroke-width", (s) => (s.first.key === crisis.main?.first.key ? "1.5px" : "0.75px"));
  const c = crisis.main;
  const words = c
    ? [`Crisis ${monthName(new Date(c.first.t))} – ${monthName(new Date(c.last.t))}`, `${c.months} months · average ${euro(c.price)}/MWh · ${amount(c.above)} days above the line`]
    : ["No month averaged above the line"];
  const title = frame.selectAll<SVGTextElement, null>("text").data([null]).join("text").attr("y", top - 16).style("fill", "var(--head)");
  title.selectAll("tspan").data(words).join("tspan").attr("dx", (_, i) => (i ? 10 : 0)).style("font-weight", (_, i) => (i ? "400" : "600")).text((d) => d);
  title.attr("x", Math.max(left, Math.min(c ? from(c) : left, right - (title.node()!.getComputedTextLength() || 0))));

  const highs: XY[] = shown.high ? a.months.map((m) => [x(m.t), y(m.high.value)]) : [];
  const monthly: XY[] = shown.month ? a.months.map((m) => [x(m.t), y(m.price)]) : [];
  const alone: XY[] = shown.system ? a.months.map((m, i) => [x(m.t), y(system[i])]) : [];
  const marks = plot(svg, "marks", [left, right], [top - 4, bottom]);
  const line = d3.line<XY>();
  const course = (cls: string, data: XY[], color: string, width: string, dash: string | null = null) =>
    marks.selectAll(`path.${cls}`).data(data.length ? [data] : []).join("path").attr("class", cls).attr("d", line)
      .style("fill", "none").style("stroke", color).style("stroke-width", width).style("stroke-dasharray", dash ?? "none").style("stroke-linejoin", "round");
  course("high", highs, INK.day, "1.25px");
  course("alone", alone, INK.average, "1.5px", "2 3");
  course("month", monthly, INK.average, "2.5px");

  const index = new Map(a.months.map((m, i) => [m.key, i]));
  const picked = state.selected ? [a.months[index.get(state.selected)!]] : [];
  layer(svg, "picked").raise().selectAll("circle").data(picked).join("circle").attr("r", 5).attr("cx", (m) => x(m.t)).attr("cy", (m) => y(m.price))
    .style("fill", INK.average).style("stroke", "var(--surface)").style("stroke-width", "1.5px");

  cursor.attach("price", box, {
    svg, x, plot: [left, top, right, bottom], grain: "month",
    span: [a.months[0].t, a.months[a.months.length - 1].t],
    pick: (t) => ui.select(monthKey(t)),
    dots: (t) => {
      const i = index.get(monthKey(t))!;
      return [
        ...(shown.high ? [{ y: y(a.months[i].high.value), color: INK.day }] : []),
        ...(shown.system ? [{ y: y(system[i]), color: INK.average }] : []),
        ...(shown.month ? [{ y: y(a.months[i].price), color: INK.average }] : []),
      ];
    },
  });
  ui.limit(svg, { scale: y, side: "left", cross: [left, right] }); // last, so it can be grabbed
}
