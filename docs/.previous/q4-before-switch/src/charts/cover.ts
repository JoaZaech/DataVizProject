// An average day's demand and what covered it: the chosen months above the usual ones, on one scale.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK, VARS } from "../../../shared";
import { SUPPLY, type Values } from "../model/analysis.ts";
import { textWidth } from "./parts.ts";
import { SOURCE, whole } from "./sources.ts";

interface Part { id: string; name: string; value: number; from: number; color: string; ink: string; demand: number }
interface Row { name: string; demand: number; imports: number; parts: Part[] }

function row(name: string, v: Values): Row {
  const imports = -(v.net ?? 0);
  const list = [
    ...SUPPLY.map((k) => ({ id: k as string, name: SOURCE[k].name, value: v[k], color: SOURCE[k].color, ink: SOURCE[k].ink })),
    ...(imports > 0 ? [{ id: "imports", name: "Imports", value: imports, color: VARS.imports.color, ink: "#222" }] : []),
  ];
  let at = 0;
  return { name, demand: v.demand, imports, parts: list.map((p) => ({ ...p, demand: v.demand, from: (at += p.value) - p.value })) };
}

export function drawCover(box: PanelBox, chosen: [string, Values], usual: [string, Values] | null, ui: Ui) {
  const svg = svgIn(box, "What covered an average day's demand");
  const rows = [row(...chosen), ...(usual ? [row(...usual)] : [])];
  const left = d3.max(rows, (r) => textWidth(svg, r.name, "value"))! + 12, right = box.width - 4;
  const gap = 30;
  const reach = d3.max(rows, (r) => Math.max(r.demand, d3.sum(r.parts, (p) => p.value)))!;
  const x = d3.scaleLinear([0, reach], [left, right - 8]);
  const wide = (p: Part) => Math.max(0, x(p.value) - x(0));

  // the key, in stacking order
  const items = [...SUPPLY.map((k) => SOURCE[k]), { name: "Imports", color: VARS.imports.color }, { name: "Demand", color: INK.average }];
  const key = svg.selectAll<SVGGElement, (typeof items)[number]>("g.key").data(items, (d) => d.name).join((enter) => {
    const g = enter.append("g").attr("class", "key");
    g.append("rect");
    g.append("text").attr("class", "tick").attr("x", 15).attr("y", 11);
    return g;
  });
  key.select("rect").attr("width", (d) => (d.name === "Demand" ? 3 : 11)).attr("x", (d) => (d.name === "Demand" ? 4 : 0)).attr("y", 1).attr("height", 11).attr("fill", (d) => d.color);
  key.select("text").text((d) => d.name);
  let at = 0, line = 0;
  key.attr("transform", function () {
    const width = this.getBBox().width;
    if (at && left + at + width > box.width) { at = 0; line++; }
    const here = `translate(${left + at},${line * 16})`;
    at += width + 16;
    return here;
  });
  const top = 40 + line * 16, thick = Math.max(24, Math.min(58, (box.height - top - 12 - gap) / 2));
  const y = (i: number) => top + i * (thick + gap);

  // ties between the same source in both bars, so a change in width is seen at once
  const ties = usual ? rows[0].parts.flatMap((p) => { const q = rows[1].parts.find((o) => o.id === p.id); return q ? [{ p, q }] : []; }) : [];
  svg.selectAll<SVGPathElement, (typeof ties)[number]>("path.tie").data(ties, (d) => d.p.id).join("path").attr("class", "tie")
    .attr("fill", (d) => d.p.color)
    .attr("d", ({ p, q }) => `M${x(p.from)},${y(0) + thick}L${x(p.from + p.value)},${y(0) + thick}L${x(q.from + q.value)},${y(1)}L${x(q.from)},${y(1)}Z`);

  const bar = svg.selectAll<SVGGElement, Row>("g.bar").data(rows, (_, i) => String(i)).join("g").attr("class", "bar").attr("transform", (_, i) => `translate(0,${y(i)})`);
  bar.selectAll("text.value").data((r) => [r]).join("text").attr("class", "value").attr("x", 0).attr("y", thick / 2).attr("dy", ".35em").text((r) => r.name);
  const part = bar.selectAll<SVGGElement, Part>("g.part").data((r) => r.parts, (p) => p.id).join((enter) => {
    const g = enter.append("g").attr("class", "part");
    g.append("rect");
    g.append("text").attr("class", "in").attr("text-anchor", "middle");
    g.append("text").attr("class", "in name").attr("text-anchor", "middle");
    return g;
  }).attr("data-item", (p) => `part-${p.id}`);
  part.order();
  part.select("rect").attr("x", (p) => x(p.from)).attr("width", wide).attr("height", thick).attr("fill", (p) => p.color);
  const fits = (text: string, p: Part) => {
    const width = textWidth(svg, text, "value");
    return width + 6 <= wide(p) && Math.abs(x(p.demand) - x(p.from + p.value / 2)) > width / 2 + 2; // the demand line stays clear
  };
  part.select("text:not(.name)").attr("x", (p) => x(p.from + p.value / 2)).attr("y", thick / 2 + 15).style("fill", (p) => p.ink)
    .text((p) => (fits(whole(p.value), p) ? whole(p.value) : ""));
  part.select("text.name").attr("x", (p) => x(p.from + p.value / 2)).attr("y", thick / 2 - 3).style("fill", (p) => p.ink)
    .text((p) => (fits(p.name, p) ? p.name : ""));
  const other = (i: number, id: string) => rows[i]?.parts.find((p) => p.id === id)?.value ?? 0;
  part.on("pointermove", (e: PointerEvent, p) => {
    ui.echo(`part-${p.id}`);
    ui.tip([[`${p.name}, GWh a day`, ""], ...rows.map((r, i) => [r.name, whole(other(i, p.id))])], e);
  }).on("pointerleave", () => { ui.echo(null); ui.tip(null); });

  // demand: where the bar has to reach; beyond it, power left the country
  bar.selectAll("line.demand").data((r) => [r]).join("line").attr("class", "demand").raise()
    .attr("x1", (r) => x(r.demand)).attr("x2", (r) => x(r.demand)).attr("y1", -5).attr("y2", thick + 5);
  bar.selectAll("text.after").data((r) => [r]).join("text").attr("class", "tick after").attr("text-anchor", "end")
    .attr("x", (r) => x(Math.max(r.demand, d3.sum(r.parts, (p) => p.value)))).attr("y", -7)
    .html((r) => `Demand ${whole(r.demand)} · <tspan class="${r.imports > 0 ? "in-imports" : "in-exports"}">${r.imports > 0 ? "imported" : "exported"} ${whole(Math.abs(r.imports))}</tspan>`);
}
