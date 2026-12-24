// Supporting part: one monthly course per source on the bar rows, with the two window means the bar is the step between.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { PERIOD, VARS } from "../../../shared";
import { EXIT, WINDOWS, utc, windowsOfMonth, type Month, type SourceId, type Values, type WindowId } from "../model/q3.ts";
import type { Band } from "./layout.ts";
import { level, month, windowName } from "./format.ts";

const DAY = 86_400_000;

export interface Course { id: SourceId; domain: [number, number] }

export function drawCourse(box: PanelBox, rows: Course[], months: Month[], means: Record<WindowId, Values>, bandsOf: Band[], ui: Ui) {
  const svg = svgIn(box, "Monthly average in GWh/day per source, 2021 to 2025, with the means of the 12 months before and after 15 April 2023");
  const left = 44, right = box.width - 16;
  const top = bandsOf[0].top, bottom = bandsOf[bandsOf.length - 1].bottom;

  const x = ui.axis(svg, { id: "month", side: "bottom", base: PERIOD, range: [left, right], cross: [top, bottom], time: true });
  const ys = rows.map((r, i) => {
    const y = ui.axis(svg, {
      id: `level-${r.id}`, side: "left", base: r.domain, range: [bandsOf[i].bottom, bandsOf[i].top], cross: [left, right], zero: true,
      ticks: Math.min(5, Math.max(2, Math.round((r.domain[1] - r.domain[0]) / 200))),
    });
    // gridlines every 200: a short row's ticks come every 100, so its odd hundreds are left out, unless that leaves one tick
    const ticks = svg.selectAll<SVGGElement, number>(`g.k-axis-level-${r.id}-left g.tick`);
    const all = ticks.data();
    let keep = all.filter((v) => v % 200 === 0);
    if (keep.length < 2) keep = all;
    if (Math.abs(y(keep[1]) - y(keep[0])) < 13) keep = [keep[0], keep[keep.length - 1]]; // labels would touch
    ticks.attr("visibility", (v) => (keep.includes(v) ? null : "hidden"));
    return y;
  });

  // The shutdown, named on the time axis below the years.
  const exit = x(utc(EXIT));
  const mark = svg.selectAll<SVGGElement, null>("g.exit").data([null]).join((enter) => {
    const g = enter.append("g").attr("class", "exit tick");
    g.append("path");
    g.append("text").attr("text-anchor", "middle").text(month(utc(EXIT)));
    return g;
  });
  mark.select("path").attr("d", `M${exit},${bottom}l5,8h-10z`);
  mark.select("text").attr("x", exit).attr("y", bottom + 38);

  const course = svg.selectAll<SVGGElement, Course>("g.course").data(rows, (d) => d.id).join((enter) => {
    const g = enter.append("g").attr("class", "course");
    g.append("path").attr("class", "months");
    return g;
  });
  course.each(function (r, i) {
    const y = ys[i], g = d3.select(this);
    g.select("path.months")
      .attr("d", d3.line<Month>().defined((m) => m.values[r.id] !== null).x((m) => x(m.mid)).y((m) => y(m.values[r.id]!))(months))
      .attr("stroke", VARS[r.id].color);
    // drawn over the zero line and heavier than it, so a mean of 0 stays visible
    g.selectAll("line.mean").data(WINDOWS.filter((w) => means[w.id][r.id] !== null)).join("line").attr("class", "mean")
      .attr("x1", (w) => x(utc(w.first))).attr("x2", (w) => x(utc(w.last) + DAY))
      .attr("y1", (w) => y(means[w.id][r.id]!)).attr("y2", (w) => y(means[w.id][r.id]!))
      .attr("stroke", VARS[r.id].color);
  });

  // One crosshair over all rows.
  const cross = svg.selectAll<SVGGElement, null>("g.cross").data([null]).join("g").attr("class", "cross");
  const surface = svg.selectAll<SVGRectElement, null>("rect.surface").data([null]).join("rect").attr("class", "surface")
    .attr("x", left).attr("y", top).attr("width", Math.max(0, right - left)).attr("height", Math.max(0, bottom - top))
    .attr("fill", "transparent").attr("tabindex", 0).attr("role", "slider").attr("aria-label", "Month, arrow keys");
  cross.raise();
  surface.raise();

  let current = months.findIndex((m) => m.month === EXIT.slice(0, 7));
  const hide = () => { cross.selectAll("*").remove(); ui.tip(null); };
  const show = (i: number, at: { clientX: number; clientY: number }) => {
    current = i;
    const m = months[i], px = x(m.mid);
    cross.selectAll("line").data([px]).join("line").attr("x1", px).attr("x2", px).attr("y1", top).attr("y2", bottom);
    cross.selectAll("circle").data(rows.filter((r) => m.values[r.id] !== null), (r) => (r as Course).id).join("circle")
      .attr("cx", px).attr("cy", (r) => ys[rows.indexOf(r)](m.values[r.id]!))
      .attr("r", 3.5).attr("fill", (r) => VARS[r.id].color);
    const windows = windowsOfMonth(m);
    ui.tip([
      ["GWh/day", month(m.start), ...windows.map(windowName)],
      ...rows.map((r) => [VARS[r.id].label, level(m.values[r.id]), ...windows.map((w) => level(means[w.id][r.id]))]),
    ], at);
    surface.attr("aria-valuetext", month(m.start));
  };
  // beside the crosshair and level with the pointer, so the table does not cover the marks it reads
  const beside = (clientX: number, clientY: number) => {
    const tip = document.querySelector<HTMLElement>(".k-tip")!;
    const { width, height } = tip.getBoundingClientRect();
    tip.style.left = `${clientX + 16 + width > innerWidth - 4 ? clientX - width - 16 : clientX + 16}px`;
    tip.style.top = `${Math.max(4, Math.min(innerHeight - height - 4, clientY - height / 2))}px`;
  };
  surface.on("pointermove", (e: PointerEvent) => {
    const t = +x.invert(d3.pointer(e, svg.node())[0]);
    const i = months.findIndex((m) => t >= m.start && t < m.end);
    if (i < 0) return hide();
    show(i, e);
    beside(e.clientX, e.clientY);
  }).on("pointerleave blur", hide)
    .on("focus keydown", (e: Event) => {
      if (e instanceof KeyboardEvent) {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        current = Math.max(0, Math.min(months.length - 1, current + step));
      } else if (!surface.node()!.matches(":focus-visible")) return;
      const at = { clientX: svg.node()!.getBoundingClientRect().left + x(months[current].mid), clientY: svg.node()!.getBoundingClientRect().top + top + 8 };
      show(current, at);
      beside(at.clientX, (bottom - top) / 2 + at.clientY);
    });
}
