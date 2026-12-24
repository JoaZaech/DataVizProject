import * as d3 from "d3";
import { page, plot, svgIn, type PanelBox, type State } from "../../kit/kit";
import { INK, LIMIT, PERIOD, VARS } from "../../shared";
import { loadDays } from "./data.ts";
import { MIN_SPAN, countOver, grainFor, grouped, keep, shareRange, trend, within, type Grain, type Period } from "./model/q1.ts";
import "./q1.css";

const days = loadDays();
const PERIODS: Record<Grain, Period[]> = { day: days, week: grouped(days, "week"), month: grouped(days, "month") };
const months = PERIODS.month;
// a period's value holds for the whole period, so the first and last reach the ends of the data: no gap at the sides
const edged = <T extends { t: number }>(all: T[]): T[] => [{ ...all[0], t: PERIOD[0] }, ...all, { ...all[all.length - 1], t: PERIOD[1] }];
const DRAWN: Record<Grain, Period[]> = { day: edged(PERIODS.day), week: edged(PERIODS.week), month: edged(PERIODS.month) };
const C = {
  monthly: "#5DAE8B", trailing: VARS.renewables.color, conventional: VARS.conventional.color,
  wind: VARS.wind.color, solar: VARS.solar.color, other: VARS.otherRenewable.color,
};
const PARTS = [
  { id: "wind", label: VARS.wind.label, color: C.wind },
  { id: "solar", label: VARS.solar.label, color: C.solar },
  { id: "other", label: VARS.otherRenewable.label, color: C.other },
] as const;

// the legend switches off renewable sources: what is left is named, and compared with conventional alone
const picked = (off: ReadonlySet<string>) => PARTS.filter((p) => !off.has(p.id));
const named = (off: ReadonlySet<string>) => {
  const on = picked(off).map((p) => p.label);
  return on.length === PARTS.length ? VARS.renewables.label : on.map((l, i) => (i ? l.toLowerCase() : l)).join(" + ") || "No renewables";
};
/** Every figure that depends on which sources are ticked. */
function compared(off: ReadonlySet<string>) {
  const periods: Record<Grain, Period[]> = { day: keep(PERIODS.day, off), week: keep(PERIODS.week, off), month: keep(PERIODS.month, off) };
  const trendOf = trend(periods.month);
  return { periods, trend: trendOf, mean: edged(trendOf), scale: shareRange(periods.day, trendOf) };
}
let data = compared(new Set());

const utc = d3.utcFormat;
const NAME: Record<Grain, (t: number) => string> = {
  day: (t) => utc("%-d %b %Y")(new Date(t)),
  week: (t) => `Week of ${utc("%-d %b %Y")(new Date(t))}`,
  month: (t) => utc("%b %Y")(new Date(t)),
};
const pct = (v: number) => `${v.toFixed(1)} %`;
const twh = (v: number) => `${v.toFixed(v < 10 ? 2 : 1)} TWh`; // a single day is a few TWh
const LEFT = 58, RIGHT = 8, TOOLS = 34, DATES = 24, NAV = 34; // px: button row, date labels, navigator

let view: [number, number] = [...PERIOD]; // the visible stretch of time
let cursor = PERIOD[1]; // the time the card reads; stays where the reader left it
let box: PanelBox, card: PanelBox, state: State;
const grain = () => grainFor(view[1] - view[0]);
const nearest = () => d3.leastIndex(data.periods[grain()], (p) => Math.abs(p.t - cursor))!;
let paint = () => {};
let sliding = false; // the navigator window is in the reader's hand: leave it where they hold it

const ui = page({
  title: "Renewable electricity in Germany",
  unit: (s) => (picked(s.hidden).length === PARTS.length ? "% of generation" : `% of ${[...picked(s.hidden).map((p) => p.label.toLowerCase()), "conventional"].join(" + ")}`),
  controls: [LIMIT],
  legend: [
    { id: "monthly", label: (s) => named(s.hidden), color: C.monthly, shape: "line" },
    { id: "trailing", label: (s) => `${named(s.hidden)}, 12-month mean`, color: C.trailing, shape: "line" },
    { id: "conventional", label: "Conventional, 12-month mean", color: C.conventional, shape: "line" },
    ...PARTS.map((p) => ({ ...p, shape: "box" as const })),
    { id: "conventionalTwh", label: "Conventional", color: C.conventional, shape: "line" },
  ],
  panels: [{ id: "chart" }, { id: "card" }],
  layout: { areas: ["chart card"], columns: "minmax(0, 1fr) 290px", rows: "minmax(0, 1fr)" },
  note: "Source: SMARD",
  draw(next, panels) {
    state = next;
    box = panels.chart;
    card = panels.card;
    draw();
  },
});

/** A new visible stretch: kept inside the data, then drawn. */
function show(next: [number, number]) {
  view = within(next, PERIOD);
  draw();
}

// the header's Reset shows the start again, dates included (captured, so the date is set before the kit redraws)
document.querySelector(".k-reset")?.addEventListener("click", () => (view = [...PERIOD]), true);

/** Share of generation above, TWh below, one time axis, no gap between them; the whole period as a navigator underneath. */
function draw() {
  const svg = svgIn(box, "Renewable share of generation in percent, and generation by source in TWh, over time");
  const top = TOOLS, bottom = box.height - DATES - NAV - 6, right = box.width - RIGHT;
  const seam = Math.round(top + (bottom - top) * 0.82); // where the share plot ends and the TWh plot begins
  const on = (id: string) => !state.hidden.has(id);
  const g = grain(), [from, to] = view;
  data = compared(state.hidden);
  const any = picked(state.hidden).length > 0; // with no renewable source there is nothing to compare
  const shown = edged(data.periods[g]).filter((p, i, all) => (all[i + 1]?.t ?? Infinity) >= from && (all[i - 1]?.t ?? -Infinity) <= to); // one past each edge
  const visible = data.periods[g].filter((p) => p.t >= from && p.t <= to); // the card never reads a date that is off the chart
  if (visible.length) cursor = Math.max(visible[0].t, Math.min(visible[visible.length - 1].t, cursor));
  const monthly = data.mean.filter((m, i) => (data.mean[i + 1]?.t ?? Infinity) >= from && (data.mean[i - 1]?.t ?? -Infinity) <= to);

  const x = ui.axis(svg, { id: "time", side: "bottom", base: view, range: [LEFT, right], cross: [top, bottom], time: true });
  const y = ui.axis(svg, { id: "share", side: "left", base: data.scale, range: [seam, top], cross: [LEFT, right], zoom: true, ticks: 8, format: (v) => `${v} %` });
  const keys = PARTS.map((p) => p.id).filter(on);
  const stack = d3.stack<Period>().keys(keys)(shown);
  const max = d3.max(shown, (p) => Math.max(d3.sum(keys, (k) => p[k]), on("conventionalTwh") ? p.conventional : 0)) || 1;
  const v = ui.axis(svg, { id: "twh", side: "left", base: [0, max], range: [bottom, seam], cross: [LEFT, right], zero: true, ticks: 3, format: (n) => `${n} TWh` });
  // the two scales meet at the seam, where their end labels would collide
  for (const [id, scale] of [["share", y], ["twh", v]] as const)
    svg.selectAll<SVGTextElement, number>(`.k-axis-${id}-left .tick text`).attr("display", (n) => (Math.abs(scale(n) - seam) < 9 ? "none" : null));

  const upper = plot(svg, "upper", [LEFT, right], [top, seam]);
  const lower = plot(svg, "lower", [LEFT, right], [seam, bottom]);

  // above the limit, tinted: a rule, so it moves with the line
  upper.selectAll("rect.q1-area").data([null]).join("rect").attr("class", "q1-area").attr("fill", INK.area).attr("opacity", 0.5)
    .attr("x", LEFT).attr("width", Math.max(0, right - LEFT)).attr("y", top).attr("height", Math.max(0, y(state.limit) - top));

  const line = <T>(layer: typeof upper, id: string, data: T[], px: (d: T) => number, py: (d: T) => number, color: string, width: number, visible: boolean) =>
    layer.selectAll<SVGPathElement, null>(`path.q1-${id}`).data([null]).join("path").attr("class", `q1-${id}`).raise()
      .attr("fill", "none").attr("stroke", color).attr("stroke-width", width).attr("display", visible ? null : "none")
      .attr("d", d3.line<T>().x(px).y(py).curve(d3.curveMonotoneX)(data));
  line(upper, "monthly", shown, (p) => x(p.t), (p) => y(p.share), C.monthly, 1.3, any && on("monthly"));
  line(upper, "conventional", monthly, (m) => x(m.t), (m) => y(100 - m.value), C.conventional, 2, any && on("conventional"));
  line(upper, "trailing", monthly, (m) => x(m.t), (m) => y(m.value), C.trailing, 3, any && on("trailing"));

  lower.selectAll<SVGPathElement, (typeof stack)[number]>("path.q1-part").data(stack, (s) => s.key).join("path").attr("class", "q1-part")
    .attr("fill", (s) => PARTS.find((p) => p.id === s.key)!.color)
    .attr("d", d3.area<d3.SeriesPoint<Period>>().curve(d3.curveMonotoneX).x((d) => x(d.data.t)).y0((d) => v(d[0])).y1((d) => v(d[1])));
  line(lower, "conv", shown, (p) => x(p.t), (p) => v(p.conventional), C.conventional, 1.5, on("conventionalTwh"));

  svg.selectAll("line.q1-seam").data([null]).join("line").attr("class", "q1-seam").attr("x1", LEFT).attr("x2", right).attr("y1", seam).attr("y2", seam);

  const cursorLine = svg.selectAll<SVGLineElement, null>("line.q1-cursor").data([null]).join("line").attr("class", "q1-cursor").attr("y1", top).attr("y2", bottom);
  // one dot per line, so each figure in the card has its place on the chart
  const dot = svg.selectAll<SVGCircleElement, "monthly" | "trailing" | "conventional">("circle.q1-point").data(["monthly", "trailing", "conventional"] as const)
    .join("circle").attr("class", "q1-point").attr("r", 4).style("fill", (id) => (id === "monthly" ? null : C[id]));
  const brush = svg.selectAll<SVGRectElement, null>("rect.q1-brush").data([null]).join("rect").attr("class", "q1-brush").attr("y", top).attr("height", bottom - top).attr("width", 0);
  paint = () => {
    const p = data.periods[g][nearest()], at = x(p.t), inside = at >= LEFT && at <= right;
    const mean = d3.scaleLinear(data.mean.map((m) => m.t), data.mean.map((m) => m.value))(p.t);
    const value = { monthly: p.share, trailing: mean, conventional: 100 - mean };
    cursorLine.attr("x1", at).attr("x2", at).attr("display", inside ? null : "none");
    dot.attr("cx", at).attr("cy", (id) => y(value[id]))
      .attr("display", (id) => (inside && any && on(id) && y(value[id]) >= top && y(value[id]) <= seam ? null : "none"));
    hit.attr("aria-valuenow", nearest()).attr("aria-valuemax", data.periods[g].length - 1).attr("aria-valuetext", `${NAME[g](p.start)}, ${named(state.hidden).toLowerCase()} ${pct(p.share)}`);
    drawCard(p, g);
  };

  // one surface over both plots and the dates: move to read, drag to zoom, scroll to zoom or pan
  const hit = svg.selectAll<SVGRectElement, null>("rect.q1-hit").data([null]).join("rect").attr("class", "q1-hit")
    .attr("x", LEFT).attr("y", top).attr("width", Math.max(0, right - LEFT)).attr("height", Math.max(0, bottom + DATES - top))
    .attr("tabindex", 0).attr("role", "slider").attr("aria-label", "Time: arrows read, plus and minus zoom, Home shows all").attr("aria-valuemin", 0);
  const px = (e: MouseEvent) => Math.max(LEFT, Math.min(right, d3.pointer(e, svg.node())[0]));
  const read = (at: number) => { cursor = +x.invert(at); paint(); };
  const zoom = (k: number, at: number) => show([at - (at - view[0]) * k, at + (view[1] - at) * k]);
  let anchor: number | null = null;
  hit.on("pointerdown", (e: PointerEvent) => {
    e.preventDefault(); // no focus ring from a mouse press
    anchor = px(e);
    hit.node()!.setPointerCapture(e.pointerId);
  }).on("pointermove", (e: PointerEvent) => {
    const at = px(e);
    read(at);
    if (anchor !== null) brush.attr("x", Math.min(anchor, at)).attr("width", Math.abs(at - anchor));
  }).on("pointerup pointercancel", (e: PointerEvent) => {
    const a = anchor, b = px(e);
    anchor = null;
    brush.attr("width", 0);
    if (a !== null && e.type === "pointerup" && Math.abs(b - a) > 8) show([+x.invert(Math.min(a, b)), +x.invert(Math.max(a, b))]);
  }).on("dblclick", () => show([...PERIOD]))
    .on("wheel", (e: WheelEvent) => {
      e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        const by = ((view[1] - view[0]) * e.deltaX) / (right - LEFT);
        show([view[0] + by, view[1] + by]);
      } else zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004), +x.invert(px(e)));
    }, { passive: false })
    .on("keydown", (e: KeyboardEvent) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key], k = { "+": 0.6, "=": 0.6, "-": 1 / 0.6 }[e.key];
      if (step) {
        const all = data.periods[g];
        cursor = all[Math.max(0, Math.min(all.length - 1, nearest() + step))].t;
        const half = (view[1] - view[0]) / 2;
        if (cursor < view[0] || cursor > view[1]) show([cursor - half, cursor + half]);
        else paint();
      } else if (k) zoom(k, Math.max(view[0], Math.min(view[1], cursor)));
      else if (e.key === "Home") show([...PERIOD]);
      else return;
      e.preventDefault();
    });

  ui.limit(svg, { scale: y, side: "left", cross: [LEFT, right] });
  // the limit's value as a button on its axis, so that it is plainly something to drag
  const limit = svg.select<SVGGElement>("g.k-limit").attr("display", y(state.limit) >= top && y(state.limit) <= seam ? null : "none"); // zoomed past it
  limit.selectAll("rect.q1-handle").data([null]).join((enter) => enter.insert("rect", "text").attr("class", "q1-handle"))
    .attr("x", 0).attr("y", y(state.limit) - 12).attr("width", LEFT).attr("height", 24).attr("rx", 12);
  limit.select("text").attr("x", LEFT / 2).attr("y", y(state.limit) + 4).attr("text-anchor", "middle").text(`↕ ${state.limit} %`);

  navigator(svg, keys, bottom + DATES + 6, right);
  tools(zoom);
  paint();
}

/** The whole period in small, with a window on the visible stretch: drag it to move, drag its edges to widen or narrow. */
function navigator(svg: d3.Selection<SVGSVGElement, unknown, null, undefined>, keys: (typeof PARTS)[number]["id"][], top: number, right: number) {
  const bottom = box.height - 1;
  const x = d3.scaleLinear(PERIOD, [LEFT, right]);
  const stack = d3.stack<Period>().keys(keys)(DRAWN.month);
  const y = d3.scaleLinear([0, d3.max(months, (m) => m.total - m.conventional)!], [bottom, top + 3]);
  const nav = svg.selectAll<SVGGElement, null>("g.q1-nav").data([null]).join((enter) => {
    const g = enter.append("g").attr("class", "q1-nav");
    g.append("rect").attr("class", "q1-track");
    g.append("g").attr("class", "q1-mini");
    g.append("g").attr("class", "q1-window");
    return g;
  });
  nav.select("rect.q1-track").attr("x", LEFT).attr("y", top).attr("width", Math.max(0, right - LEFT)).attr("height", bottom - top);
  nav.select("g.q1-mini").selectAll<SVGPathElement, (typeof stack)[number]>("path").data(stack, (s) => s.key).join("path")
    .attr("fill", (s) => PARTS.find((p) => p.id === s.key)!.color)
    .attr("d", d3.area<d3.SeriesPoint<Period>>().curve(d3.curveMonotoneX).x((d) => x(d.data.t)).y0((d) => y(d[0])).y1((d) => y(d[1])));

  const brush = d3.brushX<null>().extent([[LEFT, top], [Math.max(LEFT + 1, right), bottom]])
    .on("brush end", (e: d3.D3BrushEvent<null>) => {
      if (!e.sourceEvent) return; // our own brush.move
      sliding = e.type === "brush";
      const span = e.selection as [number, number] | null;
      if (span) show([x.invert(span[0]), x.invert(span[1])]);
      else { // a click beside the window brings it there
        const at = x.invert(d3.pointer(e.sourceEvent, svg.node())[0]), half = (view[1] - view[0]) / 2;
        show([at - half, at + half]);
      }
    });
  const layer = nav.select<SVGGElement>("g.q1-window").call(brush);
  if (!sliding) layer.call(brush.move, [x(view[0]), x(view[1])]);
  layer.selectAll("rect.q1-grip").data(view).join("rect").attr("class", "q1-grip")
    .attr("x", (t) => x(t) - 3).attr("y", top + (bottom - top) / 2 - 9).attr("width", 6).attr("height", 18).attr("rx", 3);
}

/** Zoom out, zoom in, and back to the start. */
function tools(zoom: (k: number, at: number) => void) {
  const full = view[0] <= PERIOD[0] && view[1] >= PERIOD[1], middle = (view[0] + view[1]) / 2;
  const bar = d3.select(box.el).selectAll<HTMLDivElement, null>("div.q1-tools").data([null]).join("div").attr("class", "q1-tools");
  const button = bar.selectAll<HTMLButtonElement, { id: string; text: string; label: string }>("button").data([
    { id: "out", text: "−", label: "Zoom out" }, { id: "in", text: "+", label: "Zoom in" }, { id: "reset", text: "Reset zoom", label: "Reset zoom" },
  ], (d) => d.id).join("button").attr("type", "button").attr("aria-label", (d) => d.label).attr("title", (d) => d.label).text((d) => d.text);
  // the share axis the reader rescaled: the kit marks that with its own button, which this one stands in for
  const rescaled = () => box.el.querySelector<HTMLButtonElement>(":scope > .k-unzoom");
  button.on("click", (_, d) => {
    if (d.id !== "reset") return zoom(d.id === "in" ? 0.6 : 1 / 0.6, middle);
    view = [...PERIOD];
    if (rescaled()) rescaled()!.click();
    else draw();
  });
  const state_ = () => button.property("disabled", (d) => (d.id === "out" ? full : d.id === "in" ? view[1] - view[0] <= MIN_SPAN : full && !rescaled()));
  state_();
  queueMicrotask(state_); // the kit adds its button after this draw
}

/** The period under the cursor: a spark bar of its mix, the figures, and how many months are over the limit. */
function drawCard(p: Period, g: Grain) {
  const sources = picked(state.hidden).map((s) => ({ ...s, value: p[s.id] }));
  const conventional = { id: "conventional", label: VARS.conventional.label, color: C.conventional, value: p.conventional };
  const parts = [...sources, conventional], name = named(state.hidden), months = data.periods.month;
  const at = Math.max(0, d3.bisector((m: Period) => m.start).right(months, p.t) - 1), mean = data.trend[at]; // the month holding the period's middle
  const row = (cls: string, cells: string[], color = "") =>
    `<tr class="${cls}"><th scope="row">${color ? `<i style="background:${color}"></i>` : ""}${cells[0]}</th><td>${cells[1]}</td><td>${cells[2]}</td></tr>`;
  const part = (s: { label: string; color: string; value: number }, cls = "") => row(cls, [s.label, twh(s.value), pct((100 * s.value) / p.total)], s.color);
  let x = 0;
  d3.select(card.el).selectAll<HTMLDivElement, null>("div.q1-card").data([null]).join("div").attr("class", "q1-card").html(`
    <p class="q1-head"><strong>${NAME[g](p.start)}</strong><span>${twh(p.total)}</span></p>
    <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">${parts.map((s) => {
      const w = (100 * s.value) / p.total, rect = `<rect x="${x}" width="${w}" height="10" fill="${s.color}"/>`;
      x += w;
      return rect;
    }).join("")}</svg>
    <table>
      ${part({ label: name, color: C.trailing, value: p.total - p.conventional }, "q1-sum")}
      ${part(conventional, "q1-sum")}
    </table>
    ${sources.length < 2 ? "" : `<table class="q1-section">
      <caption>${sources.length === PARTS.length ? "Renewables by source" : "By source"}</caption>
      ${sources.map((s) => part(s)).join("")}
    </table>`}
    <table class="q1-section">
      <caption>${mean.n}-month mean to ${NAME.month(months[at].start)}</caption>
      ${row("", [name, "", pct(mean.value)], C.trailing)}
      ${row("", [VARS.conventional.label, "", pct(100 - mean.value)], C.conventional)}
    </table>
    <table class="q1-section">
      <caption>Months over ${state.limit} %</caption>
      ${row("", [name, "", `${countOver(months, "share", state.limit)}`])}
      ${state.hidden.has("wind") || state.hidden.has("solar") || name === "Wind + solar" ? "" : row("", ["Wind + solar", "", `${countOver(months, "windSolar", state.limit)}`])}
    </table>`);
}
