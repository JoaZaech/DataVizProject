// What both charts share: margins, formats, the time axis, label placing and the crosshair. The kit has no crosshair and
// one tooltip box, so the two tables (one per chart) are drawn here in the kit's tooltip style.
import * as d3 from "d3";
import type { PanelBox, Ui } from "../../../kit/kit";
import type { Scale, Svg } from "../../../kit/axis";
import { MAX_WINDOW, monthsBetween, type Analysis, type Span } from "../model/q2";

export const LEFT = 46, RIGHT = 14; // the same in both panels, so their time axes align to the pixel

const whole = d3.format(",.0f");
export const euro = (v: number) => (Math.round(v) < 0 ? `−€${whole(-v)}` : `€${whole(v)}`);
export const euroMwh = (v: number) => `${euro(v)}/MWh`;
export const amount = (v: number) => whole(v);
export const dayName = d3.utcFormat("%-d %b %Y");
export const monthName = d3.utcFormat("%b %Y");
const short = d3.utcFormat("%b");
export const windowMonths = (s: Span) => `${short(new Date(s.t0))}–${short(new Date(s.t1 - 864e5))}`; // Jan–Aug
export function windowName(s: Span) {
  const a = new Date(s.t0), b = new Date(s.t1 - 864e5);
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return `${monthName(a)} – ${monthName(b)}`;
  return monthsBetween(s.first, s.last) + 1 === MAX_WINDOW ? String(a.getUTCFullYear()) : `${windowMonths(s)} ${a.getUTCFullYear()}`;
}

/** One shared time axis: a gridline per quarter; year names only where `names` is set. */
export function timeAxis(ui: Ui, svg: Svg, a: Analysis, range: [number, number], cross: [number, number], names: boolean): Scale {
  return ui.axis(svg, {
    id: "date", side: "bottom", time: true, ticks: 20, range, cross,
    base: [a.rows[0].t, a.rows[a.rows.length - 1].t],
    format: (v) => (names && new Date(v).getUTCMonth() === 0 ? String(new Date(v).getUTCFullYear()) : ""),
  });
}

/** A group made once, in the order of the first calls. */
export const layer = (svg: Svg, name: string) =>
  svg.selectAll<SVGGElement, null>(`g.${name}`).data([null]).join("g").attr("class", name);

// ---- labels -------------------------------------------------------------------------------------------------------

export type XY = [number, number];
export interface Box { x: number; y: number; w: number; h: number }
export interface Obstacles { lines: XY[][]; boxes: Box[] }

const inside = ([x, y]: XY, b: Box) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function crosses(p: XY, q: XY, b: Box) {
  if (Math.max(p[0], q[0]) < b.x || Math.min(p[0], q[0]) > b.x + b.w || Math.max(p[1], q[1]) < b.y || Math.min(p[1], q[1]) > b.y + b.h) return false;
  if (inside(p, b) || inside(q, b)) return true;
  const side = (x: number, y: number) => Math.sign((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]));
  const s = [side(b.x, b.y), side(b.x + b.w, b.y), side(b.x, b.y + b.h), side(b.x + b.w, b.y + b.h)];
  return !s.every((v) => v === s[0]);
}
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** The first candidate, best first, that stays inside `bounds` and clear of every line and box; else the least crowded. */
export function place(candidates: Box[], o: Obstacles, bounds: Box): Box {
  let best = candidates[0], least = Infinity;
  for (const b of candidates) {
    if (b.x < bounds.x || b.y < bounds.y || b.x + b.w > bounds.x + bounds.w || b.y + b.h > bounds.y + bounds.h) continue;
    const pad = { x: b.x - 3, y: b.y - 2, w: b.w + 6, h: b.h + 4 };
    let cost = o.boxes.reduce((sum, other) => sum + (overlap(pad, other) > 0 ? 500 : 0), 0);
    for (const line of o.lines) for (let i = 1; i < line.length && cost < least; i++) if (crosses(line[i - 1], line[i], pad)) cost++;
    if (cost < least) [best, least] = [b, cost];
    if (!cost) break;
  }
  return best;
}

/** Places for a w×h label around the point, nearest first. */
export function around([px, py]: XY, w: number, h: number, reach = { x: 260, y: 200 }): Box[] {
  const all: (Box & { d: number })[] = [];
  for (let dx = -reach.x; dx <= reach.x; dx += 6) for (let dy = -reach.y; dy <= reach.y; dy += 4) {
    const x = px + dx - w / 2, y = py + dy - h / 2;
    const gx = Math.max(x - px, 0, px - x - w), gy = Math.max(y - py, 0, py - y - h); // from the point to the box
    const d = Math.hypot(gx, gy);
    if (d >= 8) all.push({ x, y, w, h, d: d + Math.abs(dx) * 0.05 });
  }
  return all.sort((a, b) => a.d - b.d);
}

export interface Label {
  key: string;
  lines: { text: string; cls?: string }[];
  find: (w: number, h: number) => Box;
  from?: XY;                 // the mark it names: a leader is drawn when the label sits away from it
  tip?: string[][];          // what its hover adds
}
const LINE = 15;

/** Draws labels one after another; each one becomes an obstacle for the next. */
export function labels(svg: Svg, ui: Ui, list: Label[], o: Obstacles) {
  const g = layer(svg, "labels").selectAll<SVGGElement, Label>("g.label").data(list, (d) => d.key)
    .join((enter) => {
      const g = enter.append("g").attr("class", "label");
      g.append("line").attr("class", "leader").style("stroke", "var(--muted)");
      g.append("text");
      return g;
    });
  g.each(function (d) {
    const node = d3.select(this), text = node.select<SVGTextElement>("text");
    text.selectAll("tspan").data(d.lines).join("tspan").attr("class", (l) => l.cls ?? null)
      .attr("x", 0).attr("y", (_, i) => i * LINE).text((l) => l.text);
    text.selectAll<SVGTSpanElement, Label["lines"][number]>("tspan.value").style("font-weight", "600").style("fill", "var(--head)");
    text.style("paint-order", "stroke").style("stroke", d.key === "area" ? "var(--band)" : "var(--surface)").style("stroke-width", "3px").style("stroke-linejoin", "round");
    const w = Math.max(...text.selectAll<SVGTSpanElement, unknown>("tspan").nodes().map((n) => n.getComputedTextLength()));
    const h = d.lines.length * LINE;
    const box = d.find(Math.ceil(w), h);
    o.boxes.push(box);
    // the text is aligned towards its mark
    const side = !d.from ? "start" : box.x + box.w <= d.from[0] ? "end" : box.x >= d.from[0] ? "start" : "middle";
    const tx = side === "end" ? box.x + box.w : side === "middle" ? box.x + box.w / 2 : box.x;
    text.attr("text-anchor", side).attr("transform", `translate(${tx},${box.y + 11.5})`);
    const near: XY = d.from ? [Math.max(box.x, Math.min(d.from[0], box.x + box.w)), Math.max(box.y, Math.min(d.from[1], box.y + box.h))] : [0, 0];
    const far = d.from ? Math.hypot(near[0] - d.from[0], near[1] - d.from[1]) : 0;
    const t = far > 0 ? 6 / far : 0;
    node.select("line.leader").attr("display", far > 16 ? null : "none")
      .attr("x1", d.from ? d.from[0] + (near[0] - d.from[0]) * t : 0).attr("y1", d.from ? d.from[1] + (near[1] - d.from[1]) * t : 0)
      .attr("x2", near[0]).attr("y2", near[1]);
    if (far > 16) o.lines.push([d.from!, near]); // later labels keep off the leader too
    const tip = d.tip;
    node.attr("tabindex", tip ? 0 : null).attr("role", tip ? "img" : null).attr("aria-label", tip ? d.lines.map((l) => l.text).join(" ") : null)
      .on("pointermove", (e: PointerEvent) => { if (tip) ui.tip(tip, e); })
      .on("pointerleave blur", () => { if (tip) ui.tip(null); })
      .on("focus", () => { if (!tip) return; const r = text.node()!.getBoundingClientRect(); ui.tip(tip, { clientX: r.left, clientY: r.top }); });
  });
}

// ---- crosshair ----------------------------------------------------------------------------------------------------

export interface Hover {
  svg: Svg;
  x: Scale;
  plot: [left: number, top: number, right: number, bottom: number];
  dots: (t: number) => { y: number; t: number; color: string }[]; // the drawn points at that date
  table: (t: number) => string[][] | null;
}

export function crosshair(first: number, last: number) {
  const views = new Map<string, Hover & { tip: HTMLDivElement }>();
  let at: number | null = null;

  const hide = () => {
    at = null;
    for (const v of views.values()) { v.tip.hidden = true; v.svg.select("g.cross").attr("display", "none").selectAll("*").remove(); }
  };

  const show = (t: number) => {
    at = Math.max(first, Math.min(last, Math.round((t - first) / 864e5) * 864e5 + first));
    for (const v of views.values()) {
      const [left, top, right, bottom] = v.plot, px = v.x(at) as number;
      const g = v.svg.select<SVGGElement>("g.cross").attr("display", null);
      g.selectAll("line").data([null]).join("line").attr("x1", px).attr("x2", px).attr("y1", top).attr("y2", bottom).style("stroke", "var(--muted)");
      g.selectAll("circle").data(v.dots(at)).join("circle").attr("r", 3.5).attr("cx", (d) => v.x(d.t)).attr("cy", (d) => d.y)
        .style("fill", "var(--surface)").style("stroke", (d) => d.color).style("stroke-width", "2px");
      const rows = v.table(at);
      v.tip.hidden = !rows;
      if (!rows) continue;
      const table = document.createElement("table");
      for (const cells of rows) { const row = table.insertRow(); for (const c of cells) row.insertCell().textContent = c; }
      v.tip.replaceChildren(table);
      const box = v.svg.node()!.getBoundingClientRect(), { width } = v.tip.getBoundingClientRect();
      const sx = box.left + px;
      v.tip.style.left = `${sx + 12 + width > Math.min(innerWidth - 4, box.left + right) ? Math.max(box.left + left, sx - 12 - width) : sx + 12}px`;
      v.tip.style.top = `${box.top + top + 2}px`;
    }
  };

  /** Registers a chart and lays the pointer surface over its plot. Call after its marks and before its labels. */
  const attach = (id: string, box: PanelBox, view: Hover) => {
    let tip = views.get(id)?.tip;
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "k-tip q-tip";
      tip.hidden = true;
      document.body.append(tip);
    }
    views.set(id, { ...view, tip });
    layer(view.svg, "cross").style("pointer-events", "none").attr("display", "none").selectAll("*").remove();
    const [left, top, right, bottom] = view.plot;
    const day = (e: PointerEvent) => show(Number(view.x.invert(d3.pointer(e, view.svg.node())[0])));
    view.svg.selectAll<SVGRectElement, null>("rect.hit").data([null]).join("rect").attr("class", "hit").attr("fill", "transparent")
      .attr("x", left).attr("y", top).attr("width", Math.max(0, right - left)).attr("height", Math.max(0, bottom - top))
      .attr("tabindex", 0).attr("role", "slider").attr("aria-label", "Date").attr("aria-valuemin", first).attr("aria-valuemax", last)
      .on("pointermove pointerdown", day)
      .on("pointerleave blur", hide)
      .on("focus", function () { if (this.matches(":focus-visible")) { show(at ?? last); this.setAttribute("aria-valuetext", dayName(new Date(at!))); } })
      .on("keydown", function (e: KeyboardEvent) {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (e.key === "Escape") return hide();
        if (!step && e.key !== "Home" && e.key !== "End") return;
        e.preventDefault();
        const now = new Date(at ?? last);
        show(e.key === "Home" ? first : e.key === "End" ? last : (e.shiftKey ? d3.utcMonth.offset(now, step) : d3.utcDay.offset(now, step!)).getTime());
        this.setAttribute("aria-valuenow", String(at));
        this.setAttribute("aria-valuetext", dayName(new Date(at!)));
      });
  };

  return { attach, hide };
}
export type Crosshair = ReturnType<typeof crosshair>;
