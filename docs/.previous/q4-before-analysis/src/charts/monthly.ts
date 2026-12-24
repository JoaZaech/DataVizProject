// Net balance by month: one column per month, grouped into years; the gross flows wait in the hover.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { withZero, type Month } from "../model/q4.ts";
import { signed, twh } from "./format.ts";
import { gutter, halfNames, selectable, side } from "./parts.ts";

const name = d3.utcFormat("%b %Y");

export function drawMonthly(box: PanelBox, months: Month[], isOn: (year: number) => boolean, ui: Ui, choose: (year: number) => void) {
  const svg = svgIn(box, "Net balance by month in TWh");
  const domain = withZero(months.map((d) => d.net));
  const left = gutter(svg, domain), right = box.width - 2, top = 6, bottom = box.height - 24;
  const [first, last] = d3.extent(months, (d) => d.year) as [number, number];
  const x = ui.axis(svg, { id: "month-x", side: "bottom", base: [Date.UTC(first, 0, 1), Date.UTC(last + 1, 0, 1)], time: true, range: [left, right], cross: [top, bottom] });
  const y = ui.axis(svg, { id: "month", side: "left", base: domain, range: [bottom, top], cross: [left, right], zero: true });
  const start = (year: number) => x(Date.UTC(year, 0, 1));
  const width = (year: number) => start(year + 1) - start(year);
  const gap = 3; // on each side of a year, so twelve months read as one group
  const slot = (d: Month) => (width(d.year) - 2 * gap) / 12;
  const at = (d: Month) => start(d.year) + gap + (d.month - 1) * slot(d);

  svg.selectAll<SVGRectElement, number>("rect.band").data(d3.range(first, last + 1).filter(isOn), String)
    .join((enter) => enter.insert("rect", ":first-child").attr("class", "band"))
    .attr("x", start).attr("y", top).attr("width", width).attr("height", bottom - top).style("fill", INK.area);

  const column = svg.selectAll<SVGGElement, Month>("g.month").data(months, (d) => d.id).join((enter) => {
    const g = enter.append("g").attr("class", "month").attr("data-item", (d) => `month-${d.id}`);
    g.append("rect").attr("class", "slot").attr("fill", "transparent");
    g.append("g").attr("class", "bar").append("rect");
    return g;
  });
  column.each(function (d) { selectable(d3.select<SVGGElement, Month>(this), ui, () => choose(d.year)); })
    .on("pointermove", (e: PointerEvent, d) => ui.tip([
      ["Month", "Imports (TWh)", "Exports (TWh)", "Net balance (TWh)"],
      [name(new Date(Date.UTC(d.year, d.month - 1, 1))), twh(d.imports), twh(d.exports), d.net === null ? "–" : signed(d.net)],
    ], e))
    .on("pointerleave", () => { ui.echo(null); ui.tip(null); });
  column.select("rect.slot").attr("x", at).attr("y", top).attr("width", slot).attr("height", bottom - top);
  column.select(".bar rect")
    .attr("x", (d) => at(d) + slot(d) * 0.1).attr("width", (d) => Math.max(1, slot(d) * 0.8))
    .attr("y", (d) => y(Math.max(0, d.net ?? 0))).attr("height", (d) => Math.abs(y(d.net ?? 0) - y(0)))
    .attr("fill", (d) => side(d.net ?? 0));

  // The year names under the axis select their year, like the columns above them.
  const label = svg.selectAll<SVGGElement, number>("g.pick").data(d3.range(first, last + 1), String).join((enter) => {
    const g = enter.append("g").attr("class", "pick").attr("data-item", (d) => `name-${d}`);
    g.append("rect").attr("fill", "transparent");
    return g;
  });
  label.each(function (year) { selectable(d3.select<SVGGElement, number>(this), ui, () => choose(year)); });
  label.select("rect").attr("x", (d) => start(d) + gap).attr("y", bottom).attr("width", (d) => Math.max(0, width(d) - 2 * gap)).attr("height", box.height - bottom);

  halfNames(svg, y(0), box.height, y.domain());
}
