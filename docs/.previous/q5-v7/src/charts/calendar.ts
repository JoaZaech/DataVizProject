// Every day of the file, a row per year: where the low days are. The way into any single day.
import * as d3 from "d3";
import { points, svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { dayText, isLow, percentText, wholeText, type Day, type Def } from "../model/q5";
import { PLAIN, priceColor } from "./common";

export function drawCalendar(box: PanelBox, days: Day[], def: Def, year: string, selected: string | null, ui: Ui) {
  const svg = svgIn(box, "Calendar of all days, the low ones dark");
  const years = [...new Set(days.map((d) => d.year))];
  const left = 40, right = box.width - 4, top = 16, bottom = box.height;
  const y = d3.scaleBand(years.map(String), [top, bottom]).paddingInner(0.25);
  const x = d3.scaleLinear([0, 366], [left, right]);
  const doy = (d: Day) => (d.time - Date.UTC(d.year, 0, 1)) / 86_400_000;
  const w = Math.max(1, (right - left) / 366 - 0.4);

  svg.selectAll("text.month").data(d3.range(12)).join("text").attr("class", "month tick")
    .attr("x", (m) => x((Date.UTC(2023, m, 1) - Date.UTC(2023, 0, 1)) / 86_400_000)).attr("y", 10)
    .text((m) => d3.utcFormat("%b")(new Date(Date.UTC(2023, m, 1))));
  svg.selectAll("text.year").data(years).join("text").attr("class", "year tick")
    .attr("x", 0).attr("y", (v) => y(String(v))! + y.bandwidth() / 2 + 4).style("font-weight", (v) => (String(v) === year ? 600 : 400)).text(String);

  const marks = svg.selectAll<SVGGElement, null>("g.marks").data([null]).join("g").attr("class", "marks");
  marks.selectAll("rect.day").data(days, (d) => (d as Day).id).join("rect").attr("class", "day").attr("data-item", (d) => d.id)
    .attr("x", (d) => x(doy(d))).attr("width", w).attr("y", (d) => y(String(d.year))!).attr("height", y.bandwidth())
    .style("fill", (d) => (isLow(d, def) ? priceColor(d.price) : PLAIN)).style("opacity", (d) => (year && String(d.year) !== year ? 0.3 : isLow(d, def) ? 1 : 0.45));
  marks.selectAll("rect.sel").data(days.filter((d) => d.id === selected)).join("rect").attr("class", "sel")
    .attr("x", (d) => x(doy(d)) - 1.5).attr("width", w + 3).attr("y", (d) => y(String(d.year))! - 2).attr("height", y.bandwidth() + 4);
  points(marks, {
    items: days, id: (d) => d.id, at: (d) => [x(doy(d)) + w / 2, y(String(d.year))! + y.bandwidth() / 2], plot: [left, top, right, bottom],
    text: (d) => [[dayText(d.time), ""], ["Wind", `${percentText(d.wind)} % of demand`], ["Solar", `${percentText(d.sun)} % of demand`], ["Price", `${wholeText(d.price)} €/MWh`]],
  }, selected, ui);
}
