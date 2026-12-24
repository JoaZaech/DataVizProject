// Net balance by month, and the window of months on it: drag to draw one, drag it to move it, its edges to resize.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { monthsIn, periodName, shifted, type Range } from "../model/analysis.ts";
import { withZero, type Month } from "../model/q4.ts";
import { signed, twh } from "./format.ts";
import { gutter, halfNames, selectable, side } from "./parts.ts";

const name = d3.utcFormat("%b %Y");
const EDGE = 6; // px either side of a window edge that grabs it
type Mode = "new" | "move" | "start" | "end";
let drag: { mode: Mode; at: number; from: Range; moved: boolean } | null = null; // outlives the redraws it causes

export function drawMonthly(box: PanelBox, months: Month[], window_: Range, ui: Ui, choose: (range: Range) => void) {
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
  const ids = months.map((m) => m.id);
  const [from, to] = window_.map((id) => months[ids.indexOf(id)]);
  const a = at(from), b = at(to) + slot(to);

  svg.selectAll<SVGRectElement, null>("rect.window").data([null]).join((enter) => enter.insert("rect", ":first-child").attr("class", "window"))
    .attr("x", a).attr("y", top).attr("width", b - a).attr("height", bottom - top).style("fill", INK.area);

  svg.selectAll<SVGRectElement, Month>("rect.bar").data(months, (d) => d.id).join("rect").attr("class", "bar")
    .attr("x", (d) => at(d) + slot(d) * 0.1).attr("width", (d) => Math.max(1, slot(d) * 0.8))
    .attr("y", (d) => y(Math.max(0, d.net ?? 0))).attr("height", (d) => Math.abs(y(d.net ?? 0) - y(0)))
    .attr("fill", (d) => side(d.net ?? 0));

  svg.selectAll<SVGRectElement, number>("rect.handle").data([a, b]).join("rect").attr("class", "handle")
    .attr("x", (d) => d - 1).attr("y", top).attr("width", 2).attr("height", bottom - top);

  // The year names under the axis select their year.
  const label = svg.selectAll<SVGGElement, number>("g.pick").data(d3.range(first, last + 1), String).join((enter) => {
    const g = enter.append("g").attr("class", "pick").attr("data-item", (d) => `name-${d}`);
    g.append("rect").attr("fill", "transparent");
    return g;
  });
  label.each(function (year) { selectable(d3.select<SVGGElement, number>(this), ui, () => choose([`${year}-01`, `${year}-12`])); });
  label.select("rect").attr("x", (d) => start(d) + gap).attr("y", bottom).attr("width", (d) => Math.max(0, width(d) - 2 * gap)).attr("height", box.height - bottom);

  halfNames(svg, y(0), box.height, y.domain());

  const over = svg.selectAll<SVGRectElement, null>("rect.over").data([null]).join("rect").attr("class", "over")
    .attr("x", left).attr("y", top).attr("width", right - left).attr("height", bottom - top).attr("fill", "transparent")
    .attr("tabindex", 0).attr("role", "slider")
    .attr("aria-label", "Chosen months. Arrow keys move them, Shift with arrow keys changes the length.")
    .attr("aria-valuetext", periodName(window_));
  over.raise();
  const under = (e: PointerEvent) => Math.max(0, Math.min(months.length - 1, d3.bisector((d: Month) => at(d)).right(months, d3.pointer(e, svg.node())[0]) - 1));
  // inside a narrow window the middle still moves it: the edges are grabbed mostly from outside
  const inner = Math.min(EDGE, (b - a) / 4);
  const grab = (px: number): Mode =>
    px >= a - EDGE && px <= a + inner ? "start" : px >= b - inner && px <= b + EDGE ? "end"
      : px > a && px < b && monthsIn(window_) < ids.length ? "move" : "new";
  const dragged = (i: number): Range => {
    const { mode, at: began, from: was } = drag!;
    return mode === "new" ? ([ids[began], ids[i]].sort() as Range) : shifted(ids, was, mode, i - began);
  };
  over.on("pointerdown", (e: PointerEvent) => {
    e.preventDefault();
    over.node()!.setPointerCapture(e.pointerId);
    drag = { mode: grab(d3.pointer(e, svg.node())[0]), at: under(e), from: window_, moved: false };
  }).on("pointermove", (e: PointerEvent) => {
    const i = under(e), d = months[i];
    const mode = drag?.mode ?? grab(d3.pointer(e, svg.node())[0]);
    over.style("cursor", mode === "move" ? (drag ? "grabbing" : "grab") : mode === "new" ? "crosshair" : "ew-resize");
    if (drag && (drag.moved || i !== drag.at)) {
      drag.moved = true;
      const next = dragged(i);
      if (next.join() !== window_.join()) choose(next);
      return ui.tip(periodName(next), e);
    }
    ui.tip([
      ["Month", "Imports (TWh)", "Exports (TWh)", "Net balance (TWh)"],
      [name(new Date(Date.UTC(d.year, d.month - 1, 1))), twh(d.imports), twh(d.exports), d.net === null ? "–" : signed(d.net)],
    ], e);
  }).on("pointerup", (e: PointerEvent) => {
    if (!drag) return;
    const i = under(e), still = !drag.moved && i === drag.at;
    drag = null;
    if (still) choose([ids[i], ids[i]]); // a click is one month
  }).on("pointercancel", () => { drag = null; })
    .on("pointerleave", () => ui.tip(null))
    .on("keydown", (e: KeyboardEvent) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!by) return;
      e.preventDefault();
      choose(shifted(ids, window_, e.shiftKey ? "end" : "move", by));
    });
}
