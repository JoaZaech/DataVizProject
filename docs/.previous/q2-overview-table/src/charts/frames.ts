// One small chart per part of the system: monthly over all years with the crisis range, or day by day in the chosen month.
import * as d3 from "d3";
import { plot, svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK, VARS } from "../../../shared";
import { monthKey, type Analysis, type Field, type Row } from "../model/q2";
import { LEFT, RIGHT, amount, layer, yearAxis, type Crosshair, type XY } from "./common";

interface Frame { id: string; title: string; unit: string; fields: { field: Field; color: string }[] }
export const FRAMES: Frame[] = [
  { id: "prices", title: "Price", unit: "€/MWh · grey: neighbours", fields: [{ field: "neighbours", color: INK.context }, { field: "price", color: INK.average }] },
  { id: "residual", title: "Demand left after wind + solar", unit: "GWh/day", fields: [{ field: "residual", color: INK.average }] },
  { id: "windsolar", title: "Wind + solar", unit: "GWh/day", fields: [{ field: "windsolar", color: VARS.windsolar.color }] },
  { id: "demand", title: "Demand", unit: "GWh/day", fields: [{ field: "demand", color: INK.average }] },
  { id: "coal", title: VARS.coal.label, unit: "GWh/day", fields: [{ field: "coal", color: VARS.coal.color }] },
  { id: "gas", title: VARS.gas.label, unit: "GWh/day", fields: [{ field: "gas", color: VARS.gas.color }] },
  { id: "nuclear", title: VARS.nuclear.label, unit: "GWh/day", fields: [{ field: "nuclear", color: VARS.nuclear.color }] },
  { id: "exports", title: "Net exports", unit: "GWh/day, below 0: imports", fields: [{ field: "exports", color: VARS.exports.color }] },
];

const day = d3.utcFormat("%-d");
const shortDay = d3.utcFormat("%-d %b");
const shortMonth = d3.utcFormat("%b %Y");

export function drawFrame(box: PanelBox, a: Analysis, frame: Frame, chosen: string | null, ui: Ui, cross: Crosshair) {
  const svg = svgIn(box, `${frame.title} ${chosen ? "per day" : "per month"}`);
  const left = LEFT, right = box.width - RIGHT + 8, top = 14, bottom = box.height - 20;
  const points: Row[] = chosen ? a.rows.filter((r) => monthKey(r.t) === chosen) : a.months;
  const values = points.flatMap((p) => frame.fields.map((f) => p[f.field])).filter(Number.isFinite);
  const y = ui.axis(svg, { id: frame.id, side: "left", base: d3.extent([0, ...values]) as [number, number], range: [bottom, top], cross: [left, right], zero: true, ticks: 4 });
  const x = chosen
    ? ui.axis(svg, { id: `${frame.id}-x`, side: "bottom", time: true, base: [points[0].t, points[points.length - 1].t], range: [left + 6, right - 6], cross: [top, bottom], ticks: 8, format: (v) => day(new Date(v)) })
    : yearAxis(ui, svg, `${frame.id}-x`, [a.rows[0].t, a.rows[a.rows.length - 1].t], [left, right], [top, bottom], 6);

  const c = a.crisis;
  layer(svg, "crisis").selectAll("line").data(chosen ? [] : [c.first.t - (c.first.end - c.first.t), c.last.end]).join("line")
    .attr("x1", (t) => x(t)).attr("x2", (t) => x(t)).attr("y1", top).attr("y2", bottom).style("stroke", "var(--strong)");

  plot(svg, "marks", [left, right], [top - 4, bottom + 1]).selectAll("path").data(frame.fields, (f: any) => f.field).join("path")
    .attr("d", (f) => d3.line<XY>().defined((d) => Number.isFinite(d[1]))(points.map((p): XY => [x(p.t), y(p[f.field])])))
    .style("fill", "none").style("stroke", (f) => f.color).style("stroke-width", "1.75px").style("stroke-linejoin", "round");

  // in the monthly view a date reads its month
  const at = new Map(points.map((p) => [chosen ? p.t : monthKey(p.t), p]));
  const point = (t: number) => at.get(chosen ? t : monthKey(t));
  cross.attach(frame.id, box, {
    svg, x, plot: [left, top, right, bottom],
    dots: (t) => { const p = point(t); return p ? frame.fields.filter((f) => Number.isFinite(p[f.field])).map((f) => ({ t: p.t, y: y(p[f.field]), color: f.color })) : []; },
    read: (t) => {
      const p = point(t);
      return p ? `${(chosen ? shortDay : shortMonth)(new Date(t))}: ${[...frame.fields].reverse().map((f) => amount(p[f.field])).join(" / ")}` : "";
    },
  });
}
