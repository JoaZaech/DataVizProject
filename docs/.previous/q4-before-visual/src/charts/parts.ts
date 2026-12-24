// What the three kinds of chart here share: the direction's hue, text widths, the half names and the clickable marks.
import * as d3 from "d3";
import type { Ui } from "../../../kit/kit";
import { VARS } from "../../../shared";

export type Svg = d3.Selection<SVGSVGElement, unknown, null, undefined>;

/** Q4's override: hue follows the sign of the balance. */
export const side = (v: number) => (v < 0 ? VARS.imports.color : VARS.exports.color);

export function textWidth(svg: Svg, text: string, cls = "") {
  const node = svg.append("text").attr("class", cls).text(text);
  const width = node.node()!.getComputedTextLength();
  node.remove();
  return width;
}

/** Left of the plot: the half name, then the widest tick the axis can print. */
export const gutter = (svg: Svg, domain: number[]) =>
  Math.max(46, 28 + d3.max(d3.scaleLinear().domain(domain).nice().domain(), (v) => textWidth(svg, v.toLocaleString("en-US"), "tick"))!);

/** `Net exports` above zero, `Net imports` below, along the value axis. A side the axis doesn't have gets no name. */
export function halfNames(svg: Svg, zero: number, height: number, [lo, hi]: number[]) {
  const names = [
    { name: "Net exports", at: zero / 2, show: hi > 0 },
    { name: "Net imports", at: (zero + height) / 2, show: lo < 0 },
  ].filter((d) => d.show);
  svg.selectAll<SVGTextElement, (typeof names)[number]>("text.half").data(names, (d) => d.name).join("text")
    .attr("class", "tick half").attr("text-anchor", "middle").text((d) => d.name)
    .attr("transform", function (d) {
      const half = this.getComputedTextLength() / 2;
      return `translate(11,${Math.max(half, Math.min(height - half, d.at))}) rotate(-90)`;
    });
}

/** Pointer highlight, click and keyboard for a mark group whose `data-item` is set. */
export function selectable(g: d3.Selection<SVGGElement, any, any, any>, ui: Ui, choose: () => void) {
  g.on("pointerenter", function () { ui.echo((this as SVGGElement).dataset.item!); })
    .on("pointerleave", () => ui.echo(null))
    .on("click", choose)
    .on("keydown", (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      choose();
    });
}
