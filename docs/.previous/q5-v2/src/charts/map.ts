// The definition made visible: every day by its wind and solar share, and the two thresholds as lines to drag.
import * as d3 from "d3";
import { points, svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { corners, dayText, isLow, percentText, type Day, type Def } from "../model/q5";
import { LOW, PLAIN } from "./common";

export function drawMap(box: PanelBox, days: Day[], def: Def, year: string, move: (next: Partial<Def>) => void, ui: Ui) {
  const svg = svgIn(box, "Every day by its wind and solar share of grid load, with the two thresholds");
  const left = 40, right = box.width - 18, top = 40, bottom = box.height - 38;
  const x = ui.axis(svg, { id: "wind", side: "bottom", base: [0, d3.max(days, (d) => d.wind)!], range: [left, right], cross: [top, bottom], zero: true, format: (v) => `${v} %` });
  const y = ui.axis(svg, { id: "sun", side: "left", base: [0, d3.max(days, (d) => d.sun)!], range: [bottom, top], cross: [left, right], zero: true, format: (v) => `${v} %` });
  const name = (cls: string, text: string, px: number, py: number, anchor: string) =>
    svg.selectAll(`text.${cls}`).data([null]).join("text").attr("class", cls).attr("x", px).attr("y", py).attr("text-anchor", anchor).text(text);
  name("xname", "Wind, % of grid load →", right, box.height - 4, "end");
  name("yname", "↑ Solar, % of grid load", 0, 11, "start");

  const shown = (d: Day) => !year || String(d.year) === year;
  const marks = svg.selectAll<SVGGElement, null>("g.marks").data([null]).join("g").attr("class", "marks");
  marks.selectAll("circle").data(d3.sort(days, (d) => Number(isLow(d, def))), (d) => (d as Day).id).join("circle")
    .order().attr("data-item", (d) => d.id).attr("r", (d) => (isLow(d, def) ? 2.6 : 2))
    .attr("cx", (d) => x(d.wind)).attr("cy", (d) => y(d.sun))
    .style("fill", (d) => (isLow(d, def) ? LOW : PLAIN)).style("opacity", (d) => (shown(d) ? 0.85 : 0.12));
  points(marks, {
    items: days.filter(shown), id: (d) => d.id, at: (d) => [x(d.wind), y(d.sun)], plot: [left, top, right, bottom],
    text: (d) => [[dayText(d.time), ""], ["Wind % of load", percentText(d.wind)], ["Solar % of load", percentText(d.sun)]],
  }, null, ui);

  // how many days the two thresholds cut off; the counted group is bold
  const n = corners(days.filter(shown), def);
  const tags = [
    { id: "both", text: `Both low ${n.both}`, on: def.mode === "both" },
    { id: "wind", text: `Wind only ${n.windOnly}`, on: def.mode === "wind" },
    { id: "sun", text: `Solar only ${n.sunOnly}`, on: def.mode === "sun" },
  ];
  svg.selectAll("text.tag").data([null]).join("text").attr("class", "tag").attr("x", 0).attr("y", 28)
    .selectAll("tspan").data(tags).join("tspan").attr("dx", (_, i) => (i ? 14 : 0))
    .style("font-weight", (t) => (t.on || (def.mode !== "both" && t.id === "both") ? 600 : 400)).text((t) => t.text);
  const wx = x(def.wind), sy = y(def.sun);

  // the two thresholds: drag, or focus and use the arrow keys
  const limit = (key: "wind" | "sun", used: boolean) => {
    const flat = key === "sun", at = flat ? sy : wx;
    const g = svg.selectAll<SVGGElement, null>(`g.limit-${key}`).data([null]).join((enter) => {
      const g = enter.append("g").attr("class", `k-limit limit-${key}${key === "sun" ? " flat" : ""}`).attr("tabindex", 0).attr("role", "slider");
      g.append("line").attr("class", "hit");
      g.append("line").attr("class", "mark");
      return g;
    });
    g.raise().attr("display", used ? null : "none").attr("aria-label", `${key === "sun" ? "Solar" : "Wind"} threshold`).attr("aria-valuenow", def[key]);
    g.selectAll("line").attr("x1", flat ? left : at).attr("x2", flat ? right : at).attr("y1", flat ? at : top).attr("y2", flat ? at : bottom);
    const put = (v: number) => {
      const next = Math.max(1, Math.min(flat ? 25 : 50, Math.round(v)));
      if (next !== def[key]) move({ [key]: next });
    };
    g.on("pointerdown", (e: PointerEvent) => {
      e.preventDefault();
      const rect = svg.node()!.getBoundingClientRect();
      const drag = (m: PointerEvent) => put(flat ? y.invert(m.clientY - rect.top) : x.invert(m.clientX - rect.left));
      const up = () => { removeEventListener("pointermove", drag); removeEventListener("pointerup", up); };
      addEventListener("pointermove", drag);
      addEventListener("pointerup", up);
    }).on("keydown", (e: KeyboardEvent) => {
      const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
      if (step) { e.preventDefault(); put(def[key] + step); }
    });
  };
  limit("wind", def.mode !== "sun");
  limit("sun", def.mode !== "wind");
}
