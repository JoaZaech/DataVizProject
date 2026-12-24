// The chosen month day by day: the price, and under it the demand that wind and solar did not cover, on the same days.
import * as d3 from "d3";
import { plot, svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { monthKey, type Analysis, type Row } from "../model/q2";
import { LEFT, RIGHT, amount, dayName, type Crosshair, type XY } from "./common";

const day = d3.utcFormat("%-d");

export function drawDays(box: PanelBox, a: Analysis, chosen: string, field: "price" | "residual", ui: Ui, cross: Crosshair) {
  const svg = svgIn(box, field === "price" ? "Day-ahead price per day in €/MWh" : "Demand not covered by wind and solar per day in GWh/day");
  const left = LEFT, right = box.width - RIGHT, top = 8, bottom = box.height - 22;
  const days = a.rows.filter((r) => monthKey(r.t) === chosen);
  const there = days.filter((r) => Number.isFinite(r[field]));
  // Each axis fits its month, from zero, so the two shapes can be held against each other.
  const y = ui.axis(svg, { id: field, side: "left", base: d3.extent([0, ...there.map((r) => r[field])]) as [number, number], range: [bottom, top], cross: [left, right], zero: true, ticks: 4 });
  const x = ui.axis(svg, { id: "day", key: field, side: "bottom", time: true, base: [days[0].t, days[days.length - 1].t], range: [left + 6, right - 6], cross: [top, bottom], ticks: 16, format: (v) => day(new Date(v)) });

  plot(svg, "marks", [left, right], [top - 4, bottom + 1]).selectAll("path").data([there.map((r): XY => [x(r.t), y(r[field])])]).join("path")
    .attr("d", d3.line<XY>()).style("fill", "none").style("stroke", INK.average).style("stroke-width", "2px").style("stroke-linejoin", "round");

  const byDay = new Map<number, Row>(days.map((r) => [r.t, r]));
  cross.attach(field, box, {
    svg, x, plot: [left, top, right, bottom],
    dots: (t) => { const d = byDay.get(t); return d && Number.isFinite(d[field]) ? [{ t, y: y(d[field]), color: INK.average }] : []; },
    table: (t) => {
      const d = byDay.get(t);
      if (!d) return null;
      return field === "price"
        ? [[dayName(new Date(t)), "€/MWh"], ["Price", amount(d.price)]]
        : [[dayName(new Date(t)), "GWh/day"], ["Demand", amount(d.demand)], ["Wind + solar", amount(d.windsolar)], ["Not covered", amount(d.residual)]];
    },
  });
}
