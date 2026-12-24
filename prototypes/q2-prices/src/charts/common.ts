// What the charts share: margins, formats, the year axis and the cursor. One date is pointed at across all charts, by
// pointer, wheel or arrow keys, and it stays when the pointer leaves so the breakdown can be read.
import * as d3 from "d3";
import type { PanelBox, Ui } from "../../../kit/kit";
import type { Scale, Svg } from "../../../kit/axis";


export const LEFT = 46, RIGHT = 14;

const whole = d3.format(",.0f");
export const amount = (v: number) => (Number.isNaN(v) ? "–" : Math.round(v) < 0 ? `−${whole(-v)}` : whole(Math.abs(v)));
export const signed = (v: number) => (Math.round(v) > 0 ? `+${whole(v)}` : amount(v));
export const euro = (v: number) => (Math.round(v) < 0 ? `−€${whole(-v)}` : `€${whole(Math.abs(v))}`);
export const dayName = d3.utcFormat("%-d %b %Y");
export const monthName = d3.utcFormat("%b %Y");

/** A time axis over whole years: a gridline per tick, year names in January. */
export function yearAxis(ui: Ui, svg: Svg, id: string, base: [number, number], range: [number, number], cross: [number, number], ticks = 20): Scale {
  return ui.axis(svg, {
    id, side: "bottom", time: true, ticks, range, cross, base,
    format: (v) => (new Date(v).getUTCMonth() === 0 ? String(new Date(v).getUTCFullYear()) : ""),
  });
}

/** A group made once, in the order of the first calls. */
export const layer = (svg: Svg, name: string) =>
  svg.selectAll<SVGGElement, null>(`g.${name}`).data([null]).join("g").attr("class", name);

export type XY = [number, number];
export type Grain = "month" | "day";
export interface At { t: number; grain: Grain }

/** The date a grain stands for: the day itself, or the middle of its month, where monthly points sit. */
export function snap(t: number, grain: Grain) {
  if (grain === "day") return Math.round(t / 864e5) * 864e5;
  const start = d3.utcMonth.floor(new Date(t));
  return (start.getTime() + d3.utcMonth.offset(start, 1).getTime()) / 2;
}

export interface View {
  svg: Svg;
  x: Scale;
  plot: [left: number, top: number, right: number, bottom: number];
  grain: Grain;
  span: [first: number, last: number];                          // the dates it holds, snapped
  dots: (t: number) => { y: number; color: string }[];
  read?: (t: number | null) => void;                            // write the values into the chart
  pick?: (t: number) => void;                                   // click or Enter on a date
}

export function cursor(moved: (at: At | null) => void) {
  const views = new Map<string, View>();
  let at: At | null = null;

  const draw = () => {
    for (const v of views.values()) {
      const g = v.svg.select<SVGGElement>("g.cross");
      // a day shows its month in a monthly chart; a month says nothing about single days
      const t = at && (v.grain === "month" ? snap(at.t, "month") : at.grain === "day" ? at.t : null);
      if (t === null || t < v.span[0] || t > v.span[1]) { g.selectAll("*").remove(); v.read?.(null); continue; }
      const [, top, , bottom] = v.plot, px = v.x(t) as number;
      g.selectAll("line").data([null]).join("line").attr("x1", px).attr("x2", px).attr("y1", top).attr("y2", bottom).style("stroke", "var(--muted)");
      g.selectAll("circle").data(v.dots(t)).join("circle").attr("r", 3.5).attr("cx", px).attr("cy", (d) => d.y)
        .style("fill", "var(--surface)").style("stroke", (d) => d.color).style("stroke-width", "2px");
      v.read?.(t);
    }
  };
  const set = (next: At | null) => { at = next; draw(); moved(at); };

  /** Registers a chart and lays the pointer surface over its plot. Call after its marks. */
  const attach = (id: string, box: PanelBox, view: View) => {
    views.set(id, view);
    layer(view.svg, "cross").style("pointer-events", "none");
    const [left, top, right, bottom] = view.plot, [first, last] = view.span;
    const go = (t: number) => set({ t: Math.max(first, Math.min(last, snap(t, view.grain))), grain: view.grain });
    const under = (e: PointerEvent) => go(Number(view.x.invert(d3.pointer(e, view.svg.node())[0])));
    const step = (n: number) => {
      const from = at && at.grain === view.grain ? at.t : last;
      go(view.grain === "day" ? from + n * 864e5 : d3.utcMonth.offset(new Date(from), n).getTime());
    };
    let wheel = 0;
    view.svg.selectAll<SVGRectElement, null>("rect.hit").data([null]).join("rect").attr("class", "hit").attr("fill", "transparent")
      .attr("x", left).attr("y", top).attr("width", Math.max(0, right - left)).attr("height", Math.max(0, bottom - top))
      .attr("tabindex", 0).attr("role", "slider").attr("aria-label", "Date").attr("aria-valuemin", first).attr("aria-valuemax", last)
      .on("pointermove pointerdown", under)
      .on("click", (e: PointerEvent) => { under(e); view.pick?.(at!.t); })
      .on("wheel", (e: WheelEvent) => {
        e.preventDefault(); // over a chart the wheel moves through time
        wheel += e.deltaY + e.deltaX;
        if (Math.abs(wheel) >= 24) { step(Math.sign(wheel)); wheel = 0; }
      }, { passive: false })
      .on("keydown", function (e: KeyboardEvent) {
        const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (e.key === "Escape") return set(null);
        if (e.key === "Enter" && at) return view.pick?.(at.t);
        if (!n) return;
        e.preventDefault();
        step(n);
        const name = view.grain === "day" ? dayName : monthName;
        this.setAttribute("aria-valuenow", String(at!.t));
        this.setAttribute("aria-valuetext", name(new Date(at!.t)));
      });
  };

  return {
    attach,
    clear: () => set(null),
    refresh: () => set(at),
    /** Forget the date without drawing, before another set of charts comes. */
    reset: () => { at = null; },
  };
}
export type Cursor = ReturnType<typeof cursor>;
