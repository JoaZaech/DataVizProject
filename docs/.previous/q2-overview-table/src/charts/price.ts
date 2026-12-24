// The overview: monthly average and dearest day, the crisis as a range between two lines, and the normal upper limit.
import * as d3 from "d3";
import { plot, svgIn, type PanelBox, type State, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { monthKey, type Analysis } from "../model/q2";
import { LEFT, RIGHT, amount, dayName, layer, monthName, yearAxis, type Crosshair, type XY } from "./common";

export function drawPrice(box: PanelBox, a: Analysis, state: State, ui: Ui, cross: Crosshair) {
  const svg = svgIn(box, "Day-ahead price per month, average and highest day, in €/MWh");
  const left = LEFT, right = box.width - RIGHT, top = 34, bottom = box.height - 22;
  const shown = { month: !state.hidden.has("priceMonth"), high: !state.hidden.has("priceHigh") };
  const values = a.months.flatMap((m) => [...(shown.month ? [m.price] : []), ...(shown.high ? [m.high.value] : [])]);
  const y = ui.axis(svg, { id: "price", side: "left", base: d3.extent([0, a.high, ...values]) as [number, number], range: [bottom, top], cross: [left, right], zero: true, ticks: 6 });
  const x = yearAxis(ui, svg, "date", [a.rows[0].t, a.rows[a.rows.length - 1].t], [left, right], [top, bottom]);

  // the crisis: two lines over the plot, a bracket and its figures above
  const c = a.crisis, x0 = x(c.first.t - (c.first.end - c.first.t)), x1 = x(c.last.end);
  const frame = layer(svg, "crisis");
  frame.selectAll("line").data([[x0, top - 8, x0, bottom], [x1, top - 8, x1, bottom], [x0, top - 8, x1, top - 8]]).join("line")
    .attr("x1", (d) => d[0]).attr("y1", (d) => d[1]).attr("x2", (d) => d[2]).attr("y2", (d) => d[3]).style("stroke", "var(--strong)");
  const facts = `${c.months} months · average €${amount(c.values.price)}/MWh · ${c.values.dear} days above €${amount(a.high)}`;
  frame.selectAll("text").data([null]).join("text").attr("x", x0).attr("y", top - 16).style("fill", "var(--head)")
    .selectAll("tspan").data([`Crisis ${monthName(new Date(c.first.t))} – ${monthName(new Date(c.last.t))}`, facts]).join("tspan")
    .attr("dx", (_, i) => (i ? 10 : 0)).style("font-weight", (_, i) => (i ? "400" : "600")).text((d) => d);

  frame.selectAll("line.limit").data([y(a.high)]).join("line").attr("class", "limit").attr("x1", left).attr("x2", right)
    .attr("y1", (d) => d).attr("y2", (d) => d).style("stroke", "var(--muted)").style("stroke-dasharray", "5 4");
  frame.selectAll("text.limit").data([y(a.high)]).join("text").attr("class", "limit").attr("x", x1 + 8).attr("y", (d) => d - 5)
    .style("fill", "var(--muted)").text(`9 in 10 days were below €${amount(a.high)}`);

  const monthIndex = new Map(a.months.map((m) => [m.key, m]));
  const picked = state.selected ? [monthIndex.get(state.selected)!] : [];
  const highs: XY[] = shown.high ? a.months.map((m) => [x(m.t), y(m.high.value)]) : [];
  const monthly: XY[] = shown.month ? a.months.map((m) => [x(m.t), y(m.price)]) : [];
  const marks = plot(svg, "marks", [left, right], [top - 4, bottom]);
  const line = d3.line<XY>();
  const course = (cls: string, data: XY[], color: string, width: string) =>
    marks.selectAll(`path.${cls}`).data(data.length ? [data] : []).join("path").attr("class", cls).attr("d", line)
      .style("fill", "none").style("stroke", color).style("stroke-width", width).style("stroke-linejoin", "round");
  course("high", highs, INK.day, "1.25px");
  course("month", monthly, INK.average, "2.5px");
  layer(svg, "picked").raise().selectAll("line").data(picked).join("line").attr("x1", (m) => x(m.t)).attr("x2", (m) => x(m.t))
    .attr("y1", top).attr("y2", bottom).style("stroke", "var(--strong)").style("stroke-dasharray", "2 3");
  layer(svg, "picked").selectAll("circle").data(picked.flatMap((m) => [
    ...(shown.high ? [{ t: m.t, v: m.high.value, color: INK.day }] : []),
    ...(shown.month ? [{ t: m.t, v: m.price, color: INK.average }] : []),
  ])).join("circle").attr("r", 4.5).attr("cx", (d) => x(d.t)).attr("cy", (d) => y(d.v)).style("fill", (d) => d.color);


  cross.attach("price", box, {
    svg, x, plot: [left, top, right, bottom],
    pick: (t) => ui.select(monthKey(t)),
    dots: (t) => {
      const m = monthIndex.get(monthKey(t));
      return m ? [
        ...(shown.high ? [{ t: m.t, y: y(m.high.value), color: INK.day }] : []),
        ...(shown.month ? [{ t: m.t, y: y(m.price), color: INK.average }] : []),
      ] : [];
    },
    table: (t) => {
      const m = monthIndex.get(monthKey(t));
      if (!m) return null;
      return [
        [monthName(new Date(t)), "€/MWh"],
        ...(shown.month ? [["Average", amount(m.price)]] : []),
        ...(shown.high ? [[`Highest: ${dayName(new Date(m.high.t))}`, amount(m.high.value)]] : []),
      ];
    },
  });
}
