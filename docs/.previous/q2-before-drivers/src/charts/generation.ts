// Coal and gas generation: the monthly course of each, and its mean over the window before the crisis and the same months then.
import * as d3 from "d3";
import { plot, svgIn, type PanelBox, type State, type Ui } from "../../../kit/kit";
import { VARS } from "../../../shared";
import { genDomain, monthKey, type Analysis, type Span } from "../model/q2";
import { LEFT, RIGHT, amount, around, labels, layer, monthName, place, timeAxis, windowName, type Box, type Crosshair, type Label, type XY } from "./common";

const FUELS = ["coal", "gas"] as const;

export function drawGeneration(box: PanelBox, a: Analysis, state: State, ui: Ui, cross: Crosshair) {
  const svg = svgIn(box, "Coal and gas generation per month in GWh/day");
  const left = LEFT, right = box.width - RIGHT, top = 10, bottom = box.height - 24;
  const fuels = FUELS.filter((f) => !state.hidden.has(f));
  const shown = { month: !state.hidden.has("genMonth"), window: !state.hidden.has("window") };
  const y = ui.axis(svg, { id: "generation", side: "left", base: genDomain(a, fuels, shown), range: [bottom, top], cross: [left, right], zero: true });
  const x = timeAxis(ui, svg, a, [left, right], [top, bottom], true);
  const marks = plot(svg, "marks", [left, right], [top - 4, bottom + 1]);

  const courses = shown.month ? fuels.map((f) => ({ f, at: a.months.map((m): XY => [x(m.mid), y(m[f])]) })) : [];
  marks.selectAll("path.course").data(courses, (d: any) => d.f).join("path").attr("class", "course").attr("d", (d) => d3.line<XY>()(d.at))
    .style("fill", "none").style("stroke", (d) => VARS[d.f].color).style("stroke-width", "1.25px").style("stroke-linejoin", "round");

  const spans: { s: Span; then: boolean }[] = a.windows && shown.window ? [{ s: a.windows.before, then: false }, { s: a.windows.then, then: true }] : [];
  const means = spans.flatMap(({ s, then }) => fuels.map((f) => ({ key: `${f}-${then}`, f, then, value: s[f], x0: x(s.t0), x1: x(s.t1), y: y(s[f]) })));
  marks.selectAll("line.mean").data(means, (d: any) => d.key).join("line").attr("class", "mean")
    .attr("x1", (d) => d.x0).attr("x2", (d) => d.x1).attr("y1", (d) => d.y).attr("y2", (d) => d.y)
    .style("stroke", (d) => VARS[d.f].color).style("stroke-width", "5px");

  const monthIndex = new Map(a.months.map((m) => [m.key, m]));
  const windowAt = (t: number) => spans.find(({ s }) => t >= s.t0 && t < s.t1)?.s;
  cross.attach("generation", box, {
    svg, x, plot: [left, top, right, bottom],
    dots: (t) => {
      const m = monthIndex.get(monthKey(t));
      return shown.month && m ? fuels.map((f) => ({ t: m.mid, y: y(m[f]), color: VARS[f].color })) : [];
    },
    table: (t) => {
      const m = monthIndex.get(monthKey(t)), s = windowAt(t);
      const rows = [
        ...(shown.month && m ? [[monthName(new Date(t)), ...fuels.map((f) => amount(m[f]))]] : []),
        ...(s ? [[windowName(s), ...fuels.map((f) => amount(s[f]))]] : []),
      ];
      return rows.length && fuels.length ? [["Period", ...fuels.map((f) => `${VARS[f].label} GWh/day`)], ...rows] : null;
    },
  });

  // The means of the window in the crisis are labelled, next to their segment and clear of every line.
  const bounds: Box = { x: left + 2, y: 0, w: right - left - 2, h: bottom - 1 };
  const obstacles = { lines: [...courses.map((c) => c.at), ...means.map((m): XY[] => [[m.x0, m.y], [m.x1, m.y]])], boxes: [] as Box[] };
  const list: Label[] = means.filter((m) => m.then).map((m) => {
    const from: XY = [(m.x0 + m.x1) / 2, m.y];
    return {
      key: m.key, from, lines: [{ text: `${amount(m.value)} GWh/day`, cls: "value" }],
      find: (w, h) => {
        // above or below its own segment, inside its stretch of time (a little past the ends if the segment is short),
        // or right after its end; always nearer to it than to any other segment
        const spare = Math.max(8, (w - (m.x1 - m.x0)) / 2 + 4);
        const along = d3.range(m.x0 - spare, m.x1 + spare - w + 0.5, 2);
        const beside: (Box & { d: number })[] = d3.range(4, 100, 1).flatMap((gap) => along.flatMap((bx) =>
          [m.y - gap - h, m.y + gap].map((by) => ({ x: bx, y: by, w, h, d: gap + (by > m.y ? 16 : 0) + Math.abs(bx + w / 2 - from[0]) * 0.12 }))));
        const after = d3.range(0, 40, 4).flatMap((dx) => d3.range(-24, 25, 4).map((dy) => ({ x: m.x1 + 5 + dx, y: m.y - h / 2 + dy, w, h, d: 8 + dx + Math.abs(dy) })));
        const away = (b: Box, s: (typeof means)[number]) => Math.hypot(Math.max(s.x0 - b.x - b.w, 0, b.x - s.x1), Math.max(b.y - s.y, 0, s.y - b.y - b.h));
        const own = d3.sort([...beside, ...after], (b) => b.d).filter((b) => means.every((s) => s === m || away(b, m) < away(b, s)));
        return place(own.length ? own : around(from, w, h), obstacles, bounds);
      },
    };
  });
  layer(svg, "dots");
  labels(svg, ui, list, obstacles);
}
