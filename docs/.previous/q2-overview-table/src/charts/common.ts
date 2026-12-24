// What the charts share: margins, formats, the time axis and the crosshair. The kit has no crosshair and one tooltip box,
// so the crosshair is drawn here: a table in the kit's tooltip style, or a readout inside the chart.
import * as d3 from "d3";
import type { PanelBox, Ui } from "../../../kit/kit";
import type { Scale, Svg } from "../../../kit/axis";

export const LEFT = 46, RIGHT = 14;

const whole = d3.format(",.0f");
export const amount = (v: number) => (Number.isNaN(v) ? "–" : Math.round(v) < 0 ? `−${whole(-v)}` : whole(Math.abs(v)));
export const dayName = d3.utcFormat("%-d %b %Y");
export const monthName = d3.utcFormat("%b %Y");

/** A time axis over whole months or years: a gridline per tick, year names in January. */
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

export interface Hover {
  svg: Svg;
  x: Scale;
  plot: [left: number, top: number, right: number, bottom: number];
  dots: (t: number) => { y: number; t: number; color: string }[]; // the drawn points at that date
  table?: (t: number) => string[][] | null; // a tooltip
  read?: (t: number) => string;             // or a line of text at the top of the chart
  pick?: (t: number) => void;               // click or Enter on a date
}

export function crosshair(first: number, last: number) {
  const views = new Map<string, Hover & { tip: HTMLDivElement }>();
  let at: number | null = null;
  const range = (from: number, to: number) => { [first, last] = [from, to]; };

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
      if (v.read) g.selectAll("text").data([v.read(at)]).join("text").attr("x", right).attr("y", 10).attr("text-anchor", "end")
        .style("fill", "var(--head)").style("font-weight", "600").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "4px").text((d) => d);
      const rows = v.table?.(at) ?? null;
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

  /** Registers a chart and lays the pointer surface over its plot. Call after its marks. */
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
      .on("click", (e: PointerEvent) => { day(e); view.pick?.(at!); })
      .on("focus", function () { if (this.matches(":focus-visible")) { show(at ?? last); this.setAttribute("aria-valuetext", dayName(new Date(at!))); } })
      .on("keydown", function (e: KeyboardEvent) {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (e.key === "Escape") return hide();
        if (e.key === "Enter" && at !== null) return view.pick?.(at);
        if (!step && e.key !== "Home" && e.key !== "End") return;
        e.preventDefault();
        const now = new Date(at ?? last);
        show(e.key === "Home" ? first : e.key === "End" ? last : (e.shiftKey ? d3.utcMonth.offset(now, step) : d3.utcDay.offset(now, step!)).getTime());
        this.setAttribute("aria-valuenow", String(at));
        this.setAttribute("aria-valuetext", dayName(new Date(at!)));
      });
  };

  return { attach, hide, range };
}
export type Crosshair = ReturnType<typeof crosshair>;
