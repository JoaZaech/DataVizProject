// Net balance by year: one labelled column per year. A year is a button; the selected one is shaded.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { withZero, type YearNet } from "../model/q4.ts";
import { signed } from "./format.ts";
import { gutter, halfNames, selectable, side, textWidth } from "./parts.ts";

export function drawYearly(box: PanelBox, years: YearNet[], isOn: (year: number) => boolean, ui: Ui, choose: (year: number) => void) {
  const svg = svgIn(box, "Net balance by year in TWh");
  const domain = withZero(years.map((d) => d.net));
  const left = gutter(svg, domain), right = box.width, bottom = box.height - 18;
  const step = (right - left) / years.length;
  const figure = (d: YearNet) => (d.net === null ? "–" : signed(d.net));
  // One line where every label fits its column, otherwise the unit under the figure.
  const oneLine = d3.max(years, (d) => textWidth(svg, `${figure(d)} TWh`, "value"))! + 6 <= step;
  const room = oneLine ? 18 : 32; // above and below the plot, for the labels
  const y = ui.axis(svg, { id: "year", side: "left", base: domain, range: [bottom - room, room], cross: [left, right], zero: true });
  const at = (d: YearNet) => left + years.indexOf(d) * step;
  const wide = Math.min(step * 0.62, 64);

  svg.selectAll<SVGRectElement, YearNet>("rect.band").data(years.filter((d) => isOn(d.year)), (d) => String(d.year))
    .join((enter) => enter.insert("rect", ":first-child").attr("class", "band"))
    .attr("x", at).attr("y", 0).attr("width", step).attr("height", bottom).style("fill", INK.area);

  const column = svg.selectAll<SVGGElement, YearNet>("g.year").data(years, (d) => String(d.year)).join((enter) => {
    const g = enter.append("g").attr("class", "year").attr("tabindex", 0).attr("role", "button").attr("data-item", (d) => `year-${d.year}`);
    g.append("rect").attr("class", "slot").attr("fill", "transparent");
    g.append("g").attr("class", "bar").append("rect");
    g.append("text").attr("class", "value figure").attr("text-anchor", "middle");
    g.append("text").attr("class", "tick name").attr("text-anchor", "middle");
    return g;
  });
  column.attr("aria-pressed", (d) => isOn(d.year)).attr("aria-label", (d) => `${d.year}, ${figure(d)} TWh`)
    .each(function (d) { selectable(d3.select<SVGGElement, YearNet>(this), ui, () => choose(d.year)); });
  column.select("rect.slot").attr("x", at).attr("y", 0).attr("width", step).attr("height", box.height);
  column.select(".bar rect")
    .attr("x", (d) => at(d) + (step - wide) / 2).attr("width", wide)
    .attr("y", (d) => y(Math.max(0, d.net ?? 0))).attr("height", (d) => Math.abs(y(d.net ?? 0) - y(0)))
    .attr("fill", (d) => side(d.net ?? 0));
  column.select<SVGTextElement>("text.figure").each(function (d) {
    const mid = at(d) + step / 2, end = y(d.net ?? 0), up = (d.net ?? 0) >= 0;
    const lines = d.net === null ? [figure(d)] : oneLine ? [`${figure(d)} TWh`] : [figure(d), "TWh"];
    const first = up ? end - 6 - (lines.length - 1) * 14 : end + 15;
    d3.select(this).style("stroke", () => (isOn(d.year) ? INK.area : null)) // the halo matches the shading
      .selectAll("tspan").data(lines).join("tspan").text((t) => t).attr("x", mid).attr("y", (_, i) => first + i * 14);
  });
  column.select("text.name").attr("x", (d) => at(d) + step / 2).attr("y", box.height - 3).text((d) => d.year);

  halfNames(svg, y(0), box.height, y.domain());
}
