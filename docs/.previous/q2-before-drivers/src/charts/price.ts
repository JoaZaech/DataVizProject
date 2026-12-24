// Day-ahead price: daily and monthly lines, the percentile area, the peak and the month prices were back to normal.
import * as d3 from "d3";
import { plot, svgIn, type PanelBox, type State, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { BAND, RUN, monthKey, priceDomain, type Analysis } from "../model/q2";
import { LEFT, RIGHT, around, dayName, euro, euroMwh, labels, layer, monthName, place, timeAxis, type Box, type Crosshair, type Label, type XY } from "./common";

const whole = d3.format(",.0f");
const ordinal = (p: number) => `${Math.round(p * 100)}th`;

export function drawPrice(box: PanelBox, a: Analysis, state: State, ui: Ui, cross: Crosshair) {
  const svg = svgIn(box, "Day-ahead price per day and month in €/MWh");
  const left = LEFT, right = box.width - RIGHT, top = 8, bottom = box.height - 6;
  const shown = { day: !state.hidden.has("day"), month: !state.hidden.has("priceMonth") };
  const y = ui.axis(svg, { id: "price", side: "left", base: priceDomain(a, shown), range: [bottom, top], cross: [left, right], zero: true, ticks: 8 });
  const x = timeAxis(ui, svg, a, [left, right], [top, bottom], false);

  svg.selectAll("rect.area").data([null]).join((enter) => enter.insert("rect", ":first-child").attr("class", "area"))
    .attr("x", left).attr("width", Math.max(0, right - left)).attr("y", y(a.high)).attr("height", Math.max(0, y(a.low) - y(a.high))).style("fill", INK.area);

  const daily: XY[] = shown.day ? a.rows.filter((r) => !Number.isNaN(r.price)).map((r) => [x(r.t), y(r.price)]) : [];
  const monthly: XY[] = shown.month ? a.months.map((m) => [x(m.mid), y(m.price)]) : [];
  const marks = plot(svg, "marks", [left, right], [top - 4, bottom]);
  const line = d3.line<XY>();
  marks.selectAll("path.day").data(shown.day ? [daily] : []).join("path").attr("class", "day").attr("d", line)
    .style("fill", "none").style("stroke", INK.day).style("stroke-width", "1px").style("stroke-linejoin", "round");
  marks.selectAll("path.month").data(shown.month ? [monthly] : []).join("path").attr("class", "month").attr("d", line)
    .style("fill", "none").style("stroke", INK.average).style("stroke-width", "2.5px").style("stroke-linejoin", "round");

  // The peak is the highest point that is drawn: the day, or the month once the days are off.
  const peak = shown.day
    ? { at: [x(a.peak.t), y(a.peak.value)] as XY, value: a.peak.value, date: dayName(new Date(a.peak.t)) }
    : { at: [x(a.peakMonth.t), y(a.peakMonth.value)] as XY, value: a.peakMonth.value, date: monthName(new Date(a.peakMonth.t)) };
  const back = a.back && shown.month ? { at: [x(a.back.month.mid), y(a.back.month.price)] as XY, ...a.back } : null;
  const points = [{ key: "peak", at: peak.at }, ...(back ? [{ key: "back", at: back.at }] : [])];
  layer(svg, "dots").selectAll("circle").data(points, (d: any) => d.key).join("circle")
    .attr("cx", (d) => d.at[0]).attr("cy", (d) => d.at[1]).attr("r", (d) => (d.key === "peak" ? 4 : 5))
    .style("fill", INK.average).style("stroke", "var(--surface)").style("stroke-width", "1.5px");

  const dayIndex = new Map(a.rows.map((r) => [r.t, r])), monthIndex = new Map(a.months.map((m) => [m.key, m]));
  cross.attach("price", box, {
    svg, x, plot: [left, top, right, bottom],
    dots: (t) => {
      const d = dayIndex.get(t), m = monthIndex.get(monthKey(t));
      return [
        ...(shown.day && d && !Number.isNaN(d.price) ? [{ t: d.t, y: y(d.price), color: INK.day }] : []),
        ...(shown.month && m ? [{ t: m.mid, y: y(m.price), color: INK.average }] : []),
      ];
    },
    table: (t) => {
      const d = dayIndex.get(t), m = monthIndex.get(monthKey(t));
      const rows = [
        ...(shown.day && d && !Number.isNaN(d.price) ? [[dayName(new Date(t)), whole(d.price)]] : []),
        ...(shown.month && m ? [[monthName(new Date(t)), whole(m.price)]] : []),
      ];
      return rows.length ? [["Date", "€/MWh"], ...rows] : null;
    },
  });

  const bounds: Box = { x: left + 2, y: 0, w: right - left - 2, h: bottom };
  const obstacles = { lines: [daily, monthly].filter((l) => l.length), boxes: points.map((p) => ({ x: p.at[0] - 6, y: p.at[1] - 6, w: 12, h: 12 })) };
  const near = (from: XY) => (w: number, h: number) => place(around(from, w, h), obstacles, bounds);
  const list: Label[] = [{ key: "peak", from: peak.at, lines: [{ text: euroMwh(peak.value), cls: "value" }, { text: peak.date }], find: near(peak.at) }];
  if (back) list.push({
    key: "back", from: back.at,
    lines: [{ text: "Back to normal", cls: "value" }, { text: monthName(new Date(back.month.start)) }],
    find: near(back.at),
    tip: [["Months after peak month", "Months in range"], [String(back.after), `${RUN} in a row`]],
  });
  list.push({
    key: "area",
    lines: [{ text: `${ordinal(BAND[0])}–${ordinal(BAND[1])} percentile` }],
    // inside the area, as far left and as high as it is clear
    find: (w, h) => {
      const rows = d3.range(y(a.high) + 2, y(a.low) - h - 1, 3), cols = d3.range(left + 6, right - w - 4, 8);
      const candidates = cols.flatMap((cx) => rows.map((cy) => ({ x: cx, y: cy, w, h })));
      return place(candidates.length ? candidates : [{ x: left + 6, y: y(a.high) + 2, w, h }], obstacles, bounds);
    },
    tip: [[ordinal(BAND[0]), ordinal(BAND[1])], [`${euro(a.low)}/MWh`, `${euro(a.high)}/MWh`]],
  });
  labels(svg, ui, list, obstacles);
}
