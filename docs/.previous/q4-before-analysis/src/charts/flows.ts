// Sankey per period: neighbours, Germany, neighbours. One width per TWh across both periods.
// A two-step star needs no layout library. The side that is short of the other is the net balance.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { VARS } from "../../../shared";
import type { Partner } from "../model/q4.ts";
import { twh } from "./format.ts";

/** `net` is the file's own net export, the figure every other panel prints; the neighbour sums miss it by one day's gap. */
export interface Period { name: string; partners: Partner[]; net: number | null }
const ROW = 14, GAP = 2;

export function drawFlows(box: PanelBox, periods: Period[], order: string[], ui: Ui) {
  const svg = svgIn(box, "Flows between neighbours and Germany in TWh");
  const top = 24, bottom = box.height - 22, room = bottom - top;
  const stack = (list: Partner[], key: "imports" | "exports", k: number) => d3.sum(list, (p) => Math.max(ROW, p[key] * k) + GAP);
  const fits = (k: number) => periods.every((d) => stack(d.partners, "imports", k) <= room && stack(d.partners, "exports", k) <= room);
  let k = room / (d3.max(periods, (d) => Math.max(d3.sum(d.partners, (p) => p.imports), d3.sum(d.partners, (p) => p.exports))) || 1);
  for (let i = 0; i < 200 && !fits(k); i++) k *= 0.97;

  const half = box.width / Math.max(2, periods.length);
  const group = svg.selectAll<SVGGElement, Period>("g.period").data(periods).join("g").attr("class", "period")
    .attr("transform", (_, i) => `translate(${periods.length === 1 ? half / 2 : i * half},0)`);

  group.each(function (period) {
    const g = d3.select(this);
    g.selectAll("*").remove();
    const list = order.map((n) => period.partners.find((p) => p.name === n)!);
    const width = half - 24, centre = 12 + width / 2, label = Math.min(150, width * 0.3), node = 7, germany = 22;
    g.append("text").attr("class", "period-name").attr("x", centre).attr("y", 11).attr("text-anchor", "middle").text(period.name);
    const totals = { imports: d3.sum(list, (p) => p.imports), exports: d3.sum(list, (p) => p.exports) };
    const tall = Math.max(totals.imports, totals.exports) * k;
    const bars = totals.exports - totals.imports;
    const start = top + (room - tall) / 2; // Germany sits mid-height

    for (const key of ["imports", "exports"] as const) {
      const inbound = key === "imports";
      const x = inbound ? 12 + label : 12 + width - label - node;
      const hub = inbound ? centre - germany / 2 : centre + germany / 2;
      let y = top + (room - stack(list, key, k)) / 2, at = start;
      for (const p of list) {
        const h = p[key] * k, slot = Math.max(ROW, h), y0 = y + (slot - h) / 2;
        const item = g.append("g").attr("class", "flow").attr("data-item", p.name);
        const from = inbound ? x + node : hub, to = inbound ? hub : x;
        const [a, b] = inbound ? [y0, at] : [at, y0], half_ = (from + to) / 2;
        item.append("path").attr("fill", VARS[key].color)
          .attr("d", `M${from},${a}C${half_},${a} ${half_},${b} ${to},${b}v${h}C${half_},${b + h} ${half_},${a + h} ${from},${a + h}Z`);
        item.append("rect").attr("x", x).attr("y", y0).attr("width", node).attr("height", h).attr("fill", VARS[key].color);
        item.append("text").attr("x", inbound ? x - 5 : x + node + 5).attr("y", y + slot / 2).attr("dy", ".35em")
          .attr("text-anchor", inbound ? "end" : "start").text(`${p.name} ${twh(p[key])}`);
        item.on("pointerenter pointermove", (e: PointerEvent) => {
          ui.echo(p.name);
          ui.tip([[inbound ? `From ${p.name}` : `To ${p.name}`, `${twh(p[key])} TWh`]], e);
        }).on("pointerleave", () => { ui.echo(null); ui.tip(null); });
        y += slot + GAP;
        at += h;
      }
    }
    g.append("rect").attr("class", "germany").attr("x", centre - germany / 2).attr("y", start).attr("width", germany).attr("height", tall);
    const net = period.net ?? totals.exports - totals.imports, side = net < 0 ? "imports" : "exports";
    // the part of the longer side that has no counterpart
    g.append("rect").attr("x", bars < 0 ? centre : centre - germany / 2).attr("width", germany / 2)
      .attr("y", start + Math.min(totals.imports, totals.exports) * k).attr("height", Math.abs(bars) * k).attr("fill", VARS[side].color);
    g.append("text").attr("class", "net-name").attr("x", centre).attr("y", box.height - 6).attr("text-anchor", "middle")
      .style("fill", VARS[side].color).text(`Net ${side} ${twh(net)} TWh`);
    g.append("text").attr("class", "hub-name").attr("x", centre).attr("y", start - 5).attr("text-anchor", "middle").text("Germany");
  });
}
