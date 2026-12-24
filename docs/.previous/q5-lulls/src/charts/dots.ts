// One panel of low days: a dot per day, the period averages as ink segments, the lit days drawn again in ink.
// The price panel and the three supply panels are the same chart with another measure.
import * as d3 from "d3";
import { plot, points, svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { DOT_OPACITY, INK, PERIOD } from "../../../shared";
import type { Average, Day } from "../model/q5";

export interface DotSpec {
  label: string;                       // for a screen reader
  axis: string;                        // y axis id: panels with the same one share a scale
  domain: [number, number];
  ticks?: number;                      // how many y ticks to ask for, where the plot is tall enough
  days: Day[];                         // in date order, only those with a value
  value: (d: Day) => number;
  color: string;
  averages: Average[];
  averageName: string;                 // named once, above the plot
  averageText: (v: number) => string;
  top?: { day: Day; lines: [string, string] }; // the one labelled dot
  tip: (d: Day) => string[][];
  hover: (id: string | null) => void;  // the day under the pointer or the arrow keys
}

const R = 2.6;
type Box = [x0: number, y0: number, x1: number, y1: number];
const overlap = ([a, b, c, d]: Box, [e, f, g, h]: Box) => a < g && e < c && b < h && f < d;

/** Draws the panel and returns how to light a set of its days, the ones in `apart` larger. */
export function drawDots(box: PanelBox, spec: DotSpec, ui: Ui): (ids: ReadonlySet<string>, apart: ReadonlySet<string>) => void {
  const svg = svgIn(box, spec.label);
  const left = 40, right = box.width - 4, top = 16, bottom = box.height - 22;
  const x = ui.axis(svg, { id: "date", side: "bottom", base: PERIOD, range: [left, right], cross: [top, bottom], time: true });
  const y = ui.axis(svg, { id: spec.axis, side: "left", base: spec.domain, range: [bottom, top], cross: [left, right], zero: true, ticks: spec.ticks });
  const cx = (d: Day) => Number(x(d.time)), cy = (d: Day) => Number(y(spec.value(d)));

  const marks = plot(svg, "marks", [left - R, right + R], [top - R, bottom + R]);
  marks.selectAll("circle.day").data(spec.days, (d: any) => d.id).join("circle").attr("class", "day")
    .attr("cx", cx).attr("cy", cy).attr("r", R).attr("fill", spec.color).attr("fill-opacity", DOT_OPACITY);
  const segments = spec.averages.map((a) => ({ ...a, x0: Number(x(a.from)) + 1.5, x1: Number(x(a.to)) - 1.5, y: Number(y(a.value)) }));
  marks.selectAll("line.average").data(segments, (d: any) => d.id).join("line").attr("class", "average")
    .attr("x1", (s) => s.x0).attr("x2", (s) => s.x1).attr("y1", (s) => s.y).attr("y2", (s) => s.y).attr("stroke", INK.average);

  // ---- labels: each goes where it hides the fewest dots, above its segment if that is as good ----
  const labels = svg.selectAll<SVGGElement, null>("g.labels").data([null]).join("g").attr("class", "labels");
  const dots = spec.days.map((d) => [cx(d), cy(d)]);
  const taken: Box[] = segments.map((s) => [s.x0, s.y - 2, s.x1, s.y + 2]);
  const cost = (b: Box) =>
    dots.filter(([px, py]) => px > b[0] - R && px < b[2] + R && py > b[1] - R && py < b[3] + R).length
    + 100 * taken.filter((t) => overlap(b, t)).length
    + (b[0] < left || b[2] > box.width || b[1] < 2 || b[3] > bottom ? 1000 : 0);
  const best = <T extends { box: Box }>(options: T[]) => {
    const o = options[d3.minIndex(options, (c) => cost(c.box))];
    taken.push(o.box);
    return o;
  };
  const widest = (node: SVGTextElement, text: string) => { node.textContent = text; return node.getComputedTextLength(); };

  // the labelled dot first: it has the least freedom
  const topData = spec.top ? [spec.top] : [];
  const topText = labels.selectAll<SVGGElement, NonNullable<DotSpec["top"]>>("g.top").data(topData).join((enter) => {
    const g = enter.append("g").attr("class", "top");
    g.append("text").attr("class", "value");
    g.append("text").attr("class", "tick");
    return g;
  });
  topText.each(function (t) {
    const [first, second] = d3.select(this).selectAll<SVGTextElement, unknown>("text").nodes();
    const w = Math.max(widest(first, t.lines[0]), widest(second, t.lines[1])), px = cx(t.day), py = cy(t.day);
    const at = (anchor: "start" | "end", dy: number) => {
      const tx = anchor === "end" ? px - 7 : px + 7;
      return { anchor, tx, ty: py + dy, box: [anchor === "end" ? tx - w : tx, py + dy - 11, anchor === "end" ? tx : tx + w, py + dy + 17] as Box };
    };
    const o = best([at("end", 4), at("start", 4), at("end", 16), at("start", 16)]);
    d3.select(this).selectAll("text").attr("text-anchor", o.anchor).attr("x", o.tx).attr("y", (_, i) => o.ty + i * 14);
  });

  labels.selectAll("text.average").data(segments, (d: any) => d.id).join("text").attr("class", "value average").attr("text-anchor", "middle")
    .each(function (s) {
      const w = widest(this as SVGTextElement, spec.averageText(s.value));
      const mid = (s.x0 + s.x1) / 2, slide = Math.max(0, (s.x1 - s.x0 - w) / 2);
      const options = [s.y - 6, s.y + 15, s.y - 20, s.y + 29].flatMap((base) => [0, slide, -slide, w / 3, -w / 3].map((dx) => (
        { tx: mid + dx, ty: base, box: [mid + dx - w / 2, base - 10, mid + dx + w / 2, base + 2] as Box })));
      const o = best(options);
      d3.select(this).attr("x", o.tx).attr("y", o.ty);
    });

  // the name of the segments, once, at the top right
  const key = svg.selectAll<SVGGElement, null>("g.key").data([null]).join((enter) => {
    const g = enter.append("g").attr("class", "key");
    g.append("line").attr("class", "average");
    g.append("text").attr("class", "tick").attr("text-anchor", "end");
    return g;
  });
  const name = key.select<SVGTextElement>("text").attr("x", box.width - 2).attr("y", 11).text(spec.averageName);
  const end = box.width - 8 - name.node()!.getComputedTextLength();
  key.select("line").attr("x1", end - 16).attr("x2", end).attr("y1", 7).attr("y2", 7).attr("stroke", INK.average);

  // ---- the readout goes where it hides the least on the whole page: every panel shows the pointed day ----
  let pointed: string | null = null;
  const tip: Ui["tip"] = (text, at) => {
    ui.tip(text, at);
    const d = spec.days.find((o) => o.id === pointed);
    if (!text || !d) return;
    const { width: w, height: h } = document.querySelector(".k-tip")!.getBoundingClientRect();
    const own = svg.node()!.getBoundingClientRect(), px = own.left + cx(d), py = own.top + cy(d);
    // what it would hide, by how much that costs: the lit days are what is being compared
    const hidden = ([[".k-body g.lit circle", 1000], [".k-body .average, .k-body g.top text, .episodes tbody tr.lit", 8], [".k-body circle.day, .episodes tbody tr", 1]] as const)
      .flatMap(([what, weight]) => [...document.querySelectorAll(what)].map((el) => ({ r: el.getBoundingClientRect(), weight })));
    const xs = [px + 12, px - 12 - w, own.left, own.right - w], ys = [py - h - 10, py + 16, own.top, own.bottom - h, own.top - h, own.bottom];
    const spots = xs.flatMap((x) => ys.map((y): Box => {
      const x0 = Math.max(4, Math.min(innerWidth - w - 4, x)), y0 = Math.max(4, Math.min(innerHeight - h - 4, y));
      return [x0, y0, x0 + w, y0 + h];
    }));
    const spot = d3.least(spots, (b) => 1000 * d3.sum(hidden, ({ r, weight }) => (overlap(b, [r.left, r.top, r.right, r.bottom]) ? weight : 0))
      + Math.hypot((b[0] + b[2]) / 2 - px, (b[1] + b[3]) / 2 - py))!; // then the nearest
    // the kit puts the box 12 px right of the point and 10 px above it
    ui.tip(text, { clientX: spot[0] - 12, clientY: spot[1] + h + 10 });
  };
  points(marks, { items: spec.days, id: (d) => d.id, at: (d) => [cx(d), cy(d)], text: spec.tip, plot: [left - R, top - R, right + R, bottom + R], choose: () => {} },
    null, { ...ui, tip, echo: (id) => { pointed = id; spec.hover(id); } });
  marks.select("rect.k-points").attr("aria-label", `${spec.label}: ${spec.days.length} days, arrow keys to walk through them`);

  // on a segment or its label, and not right on a dot: how many days the average covers
  marks.on("pointermove.segment", (e: PointerEvent) => {
    const [px, py] = d3.pointer(e, svg.node());
    if (dots.some(([qx, qy]) => Math.hypot(qx - px, qy - py) <= R + 2)) return;
    const s = segments.find((s) => px >= s.x0 && px <= s.x1 && Math.abs(py - s.y) <= 4);
    if (!s) return;
    spec.hover(null);
    ui.tip([["Days", String(s.days)]], e);
  });

  const over = svg.selectAll<SVGGElement, null>("g.lit").data([null]).join("g").attr("class", "lit");
  return (ids, apart) => {
    over.selectAll("circle").data(spec.days.filter((d) => ids.has(d.id)), (d: any) => d.id).join("circle")
      .attr("cx", cx).attr("cy", cy).attr("r", (d) => (apart.has(d.id) ? R + 1.8 : R)).attr("fill", INK.highlight);
  };
}
