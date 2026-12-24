// Day-ahead price per month: the average and the dearest day, over the percentile area. A click picks the month shown below.
import * as d3 from "d3";
import { plot, svgIn, type PanelBox, type State, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { BAND, monthKey, priceDomain, type Analysis } from "../model/q2";
import { LEFT, RIGHT, dayName, euro, labels, layer, monthName, place, timeAxis, type Box, type Crosshair, type XY } from "./common";

const whole = d3.format(",.0f");
const ordinal = (p: number) => `${Math.round(p * 100)}th`;

export function drawPrice(box: PanelBox, a: Analysis, state: State, ui: Ui, cross: Crosshair, chosen: string) {
  const svg = svgIn(box, "Day-ahead price per month, average and highest day, in €/MWh");
  const left = LEFT, right = box.width - RIGHT, top = 8, bottom = box.height - 22;
  const shown = { month: !state.hidden.has("priceMonth"), high: !state.hidden.has("priceHigh") };
  const y = ui.axis(svg, { id: "price", side: "left", base: priceDomain(a, shown), range: [bottom, top], cross: [left, right], zero: true, ticks: 8 });
  const x = timeAxis(ui, svg, a, [left, right], [top, bottom], true);

  svg.selectAll("rect.area").data([null]).join((enter) => enter.insert("rect", ":first-child").attr("class", "area"))
    .attr("x", left).attr("width", Math.max(0, right - left)).attr("y", y(a.high)).attr("height", Math.max(0, y(a.low) - y(a.high))).style("fill", INK.area);

  // both are monthly figures, drawn at mid-month; the dearest day's own date is in the hover
  const highs: XY[] = shown.high ? a.months.map((m) => [x(m.mid), y(m.high.value)]) : [];
  const monthly: XY[] = shown.month ? a.months.map((m) => [x(m.mid), y(m.price)]) : [];
  const marks = plot(svg, "marks", [left, right], [top - 4, bottom]);
  const line = d3.line<XY>();
  const course = (cls: string, data: XY[], color: string, width: string) =>
    marks.selectAll(`path.${cls}`).data(data.length ? [data] : []).join("path").attr("class", cls).attr("d", line)
      .style("fill", "none").style("stroke", color).style("stroke-width", width).style("stroke-linejoin", "round");
  course("high", highs, INK.day, "1.25px");
  course("month", monthly, INK.average, "2.5px");

  const monthIndex = new Map(a.months.map((m) => [m.key, m]));
  // the month shown below: a thin line and a dot on each course
  const picked = monthIndex.get(chosen)!;
  layer(svg, "picked").selectAll("line").data([picked]).join("line").attr("x1", x(picked.mid)).attr("x2", x(picked.mid))
    .attr("y1", top).attr("y2", bottom).style("stroke", "var(--strong)").style("stroke-dasharray", "3 3");
  layer(svg, "picked").selectAll("circle").data([
    ...(shown.high ? [{ v: picked.high.value, color: INK.day }] : []),
    ...(shown.month ? [{ v: picked.price, color: INK.average }] : []),
  ]).join("circle").attr("r", 4).attr("cx", x(picked.mid)).attr("cy", (d) => y(d.v)).style("fill", (d) => d.color);
  cross.attach("price", box, {
    svg, x, plot: [left, top, right, bottom],
    pick: (t) => ui.select(monthKey(t)),
    dots: (t) => {
      const m = monthIndex.get(monthKey(t));
      return m ? [
        ...(shown.high ? [{ t: m.mid, y: y(m.high.value), color: INK.day }] : []),
        ...(shown.month ? [{ t: m.mid, y: y(m.price), color: INK.average }] : []),
      ] : [];
    },
    table: (t) => {
      const m = monthIndex.get(monthKey(t));
      if (!m) return null;
      return [
        [monthName(new Date(t)), "€/MWh"],
        ...(shown.month ? [["Average", whole(m.price)]] : []),
        ...(shown.high ? [[`Highest: ${dayName(new Date(m.high.t))}`, whole(m.high.value)]] : []),
      ];
    },
  });

  const bounds: Box = { x: left + 2, y: 0, w: right - left - 2, h: bottom };
  const obstacles = { lines: [highs, monthly, [[x(picked.mid), top], [x(picked.mid), bottom]] as XY[]].filter((l) => l.length), boxes: [] as Box[] };
  labels(svg, ui, [{
    key: "area",
    lines: [{ text: `${ordinal(BAND[0])}–${ordinal(BAND[1])} percentile of days` }],
    // inside the area, as far left and as high as it is clear
    find: (w, h) => {
      const rows = d3.range(y(a.high) + 2, y(a.low) - h - 1, 3), cols = d3.range(left + 6, right - w - 4, 8);
      const candidates = cols.flatMap((cx) => rows.map((cy) => ({ x: cx, y: cy, w, h })));
      return place(candidates.length ? candidates : [{ x: left + 6, y: y(a.high) + 2, w, h }], obstacles, bounds);
    },
    tip: [[ordinal(BAND[0]), ordinal(BAND[1])], [`${euro(a.low)}/MWh`, `${euro(a.high)}/MWh`]],
  }], obstacles);
  layer(svg, "labels").raise();
}
