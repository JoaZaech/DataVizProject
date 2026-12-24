// The small charts: the system in energy and in money, monthly over all years or day by day in the chosen month.
import * as d3 from "d3";
import { plot, svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK, VARS } from "../../../shared";
import { monthKey, type Analysis, type Field, type Row, type Stretch } from "../model/q2";
import { LEFT, RIGHT, amount, dayName, layer, monthName, yearAxis, type Cursor, type XY } from "./common";

interface Frame { id: string; title: string; unit: string; series: { field: Field; name: string; color: string }[] }
const imports = { color: VARS.imports.color }, exports = { color: VARS.exports.color };
export const FRAMES: Frame[] = [
  { id: "cover", title: "Demand, wind + solar", unit: "GWh/day", series: [
    { field: "demand", name: "Demand", color: INK.average }, { field: "windsolar", name: VARS.windsolar.label, color: VARS.windsolar.color }] },
  { id: "plants", title: "Power plants", unit: "GWh/day", series: [
    { field: "coal", name: VARS.coal.label, color: VARS.coal.color }, { field: "gas", name: VARS.gas.label, color: VARS.gas.color },
    { field: "nuclear", name: VARS.nuclear.label, color: VARS.nuclear.color }] },
  { id: "trade", title: "Imports and exports", unit: "GWh/day", series: [
    { field: "imports", name: "Imports", ...imports }, { field: "exports", name: "Exports", ...exports }] },
  { id: "cost", title: "What the demand cost", unit: "€M/day at the day-ahead price", series: [
    { field: "demandValue", name: "Demand × price", color: INK.average }] },
  { id: "value", title: "Imports cost, exports earned", unit: "€M/day at the German price", series: [
    { field: "importValue", name: "Imports", ...imports }, { field: "exportValue", name: "Exports", ...exports }] },
];

const day = d3.utcFormat("%-d");

export function drawFrame(box: PanelBox, a: Analysis, frame: Frame, chosen: string | null, stretches: Stretch[], ui: Ui, cursor: Cursor) {
  const svg = svgIn(box, `${frame.title} ${chosen ? "per day" : "per month"}`);
  const left = LEFT, right = box.width - RIGHT + 8, top = 20, bottom = box.height - 20;
  const points: Row[] = chosen ? a.rows.filter((r) => monthKey(r.t) === chosen) : a.months;
  const values = points.flatMap((p) => frame.series.map((s) => p[s.field])).filter(Number.isFinite);
  const y = ui.axis(svg, { id: frame.id, side: "left", base: d3.extent([0, ...values]) as [number, number], range: [bottom, top], cross: [left, right], zero: true, ticks: 4 });
  const x = chosen
    ? ui.axis(svg, { id: `${frame.id}-x`, side: "bottom", time: true, base: [points[0].t, points[points.length - 1].t], range: [left + 6, right - 6], cross: [top, bottom], ticks: 8, format: (v) => day(new Date(v)) })
    : yearAxis(ui, svg, `${frame.id}-x`, [a.rows[0].t, a.rows[a.rows.length - 1].t], [left, right], [top, bottom], 6);

  layer(svg, "crisis").selectAll("line").data(chosen ? [] : stretches.flatMap((s) => [s.first.t - (s.first.end - s.first.t), s.last.end])).join("line")
    .attr("x1", (t) => x(t)).attr("x2", (t) => x(t)).attr("y1", top).attr("y2", bottom).style("stroke", "var(--line)");

  plot(svg, "marks", [left, right], [top - 4, bottom + 1]).selectAll("path").data(frame.series, (s: any) => s.field).join("path")
    .attr("d", (s) => d3.line<XY>().defined((d) => Number.isFinite(d[1]))(points.map((p): XY => [x(p.t), y(p[s.field])])))
    .style("fill", "none").style("stroke", (s) => s.color).style("stroke-width", "1.75px").style("stroke-linejoin", "round");

  const at = new Map(points.map((p) => [p.t, p]));
  // the key names the series in their colours, and carries their values at the date pointed at
  const key = layer(svg, "key").selectAll("text.names").data([null]).join("text").attr("class", "names").attr("x", 0).attr("y", 10);
  const date = layer(svg, "key").selectAll("text.date").data([null]).join("text").attr("class", "date").attr("x", right).attr("y", 10)
    .attr("text-anchor", "end").style("fill", "var(--muted)");
  const read = (t: number | null) => {
    const p = t === null ? undefined : at.get(t);
    key.selectAll("tspan").data(frame.series).join("tspan").attr("dx", (_, i) => (i ? 10 : 0)).style("fill", (s) => s.color)
      .style("font-weight", "600").text((s) => (p ? `${s.name} ${amount(p[s.field])}` : s.name));
    date.text(p ? (chosen ? dayName : monthName)(new Date(t!)) : "");
  };
  read(null);

  cursor.attach(frame.id, box, {
    svg, x, plot: [left, top, right, bottom], grain: chosen ? "day" : "month",
    span: [points[0].t, points[points.length - 1].t],
    pick: chosen ? undefined : (t) => ui.select(monthKey(t)),
    dots: (t) => { const p = at.get(t); return p ? frame.series.filter((s) => Number.isFinite(p[s.field])).map((s) => ({ y: y(p[s.field]), color: s.color })) : []; },
    read,
  });
}
