// From the usual net balance to the chosen months', one step per cause of the gap between them; and the price beside it.
// Balance as everywhere on this page: above zero export, below import.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import type { Difference, Values } from "../model/analysis.ts";
import { halfNames, side, textWidth } from "./parts.ts";
import { SOURCE, whole } from "./sources.ts";

interface Step { id: string; label: [string, string]; from: number; to: number; swatch: string; tip: string[][] }

/** `More demand`, `Less coal`, `No nuclear`. */
export function stepName(key: Difference["steps"][number]["key"], period: number, usual: number): [string, string] {
  const what = key === "demand" ? "demand" : SOURCE[key].short;
  return [Math.round(period) === 0 ? "No" : period > usual ? "More" : "Less", what];
}

/** All years are their own usual: say so instead of leaving the panel empty. */
export function drawNoBridge(box: PanelBox) {
  const svg = svgIn(box, "No months chosen to compare");
  svg.classed("none", true).selectAll("text.none").data([null]).join("text").attr("class", "tick none").attr("text-anchor", "middle")
    .attr("x", box.width / 2).attr("y", box.height / 2).text("Choose months on the Overview to compare them with usual.");
}

export function drawBridge(box: PanelBox, d: Difference, name: string, ui: Ui) {
  const svg = svgIn(box, `From the usual net balance to ${name}, GWh a day`);
  svg.classed("none", false).selectAll("text.none").remove();
  const balance = (imports: number) => -imports;
  let at = balance(d.imports.usual);
  const steps: Step[] = [{ id: "usual", label: ["Usual", ""], from: 0, to: at, swatch: "none", tip: [["Usual", "GWh a day"], ["Net balance", whole(at)]] }];
  const add = (id: string, label: [string, string], effect: number, swatch: string, tip: string[][]) => {
    steps.push({ id, label, from: at, to: (at -= effect), swatch, tip });
  };
  // what adds imports first, largest first; then what takes away
  for (const s of d3.sort(d.steps.filter((s) => Math.abs(s.effect) >= 0.5), (s) => -s.effect)) {
    const what = s.key === "demand" ? "Demand" : SOURCE[s.key].name;
    add(s.key, stepName(s.key, s.period, s.usual), s.effect, s.key === "demand" ? INK.average : SOURCE[s.key].color,
      [[what, "GWh a day"], [name, whole(s.period)], ["Usual", whole(s.usual)]]);
  }
  add("rest", ["Not in", "the data"], d.rest, "none", [["The file’s demand, generation and", ""], ["trade figures do not add up exactly", `${whole(Math.abs(d.rest))} GWh`]]);
  steps.push({ id: "period", label: [name, ""], from: 0, to: balance(d.imports.period), swatch: "none", tip: [[name, "GWh a day"], ["Net balance", whole(balance(d.imports.period))]] });

  const left = 56, right = box.width - 2, top = 18, bottom = box.height - 46;
  const values = steps.flatMap((s) => [s.from, s.to]);
  const y = ui.axis(svg, { id: "bridge", side: "left", base: [Math.min(0, d3.min(values)!), Math.max(0, d3.max(values)!)], range: [bottom - 12, top], cross: [left, right], zero: true });
  const slot = (right - left) / steps.length, wide = Math.min(slot * 0.66, 54);
  const mid = (i: number) => left + slot * (i + 0.5);
  const ends = (s: Step) => s.id === "usual" || s.id === "period";

  svg.selectAll<SVGLineElement, Step>("line.join").data(steps.slice(0, -1), (s) => s.id).join("line").attr("class", "join")
    .attr("x1", (_, i) => mid(i) + wide / 2).attr("x2", (_, i) => mid(i + 1) - wide / 2).attr("y1", (s) => y(s.to)).attr("y2", (s) => y(s.to));
  // a long period name takes both label lines
  for (const s of [steps[0], steps[steps.length - 1]]) {
    const cut = s.label[0].lastIndexOf(" ");
    if (cut > 0 && textWidth(svg, s.label[0], "tick") > slot - 4) s.label = [s.label[0].slice(0, cut), s.label[0].slice(cut + 1)];
  }
  const g = svg.selectAll<SVGGElement, Step>("g.step").data(steps, (s) => s.id).join((enter) => {
    const g = enter.append("g").attr("class", "step");
    g.append("rect").attr("class", "slot").attr("fill", "transparent");
    g.append("g").attr("class", "bar").append("rect");
    g.append("text").attr("class", "value").attr("text-anchor", "middle");
    g.append("text").attr("class", "tick one").attr("text-anchor", "middle");
    g.append("text").attr("class", "tick two").attr("text-anchor", "middle");
    g.append("rect").attr("class", "swatch");
    return g;
  });
  const index = (s: Step) => steps.findIndex((o) => o.id === s.id);
  g.select("rect.slot").attr("x", (s) => mid(index(s)) - slot / 2).attr("width", slot).attr("y", 0).attr("height", box.height);
  g.select(".bar rect").attr("x", (s) => mid(index(s)) - wide / 2).attr("width", wide)
    .attr("y", (s) => y(Math.max(s.from, s.to))).attr("height", (s) => Math.max(1, Math.abs(y(s.to) - y(s.from))))
    .attr("fill", (s) => side(ends(s) ? s.to : s.to - s.from)).attr("fill-opacity", (s) => (ends(s) ? 1 : s.id === "rest" ? 0.3 : 0.75));
  g.select("text.value").attr("x", (s) => mid(index(s))).attr("y", (s) => (s.to < s.from ? y(s.to) + 15 : y(Math.max(s.from, s.to)) - 5))
    .text((s) => (ends(s) ? whole(s.to) : `${s.to > s.from ? "+" : ""}${whole(s.to - s.from)}`));
  g.select("text.one").attr("x", (s) => mid(index(s))).attr("y", box.height - 26).text((s) => s.label[0]);
  g.select("text.two").attr("x", (s) => mid(index(s))).attr("y", box.height - 12).text((s) => s.label[1]);
  g.select("rect.swatch").attr("x", (s) => mid(index(s)) - 10).attr("y", box.height - 7).attr("width", 20).attr("height", 5).attr("fill", (s) => s.swatch);
  g.on("pointermove", (e: PointerEvent, s) => ui.tip(s.tip, e)).on("pointerleave", () => ui.tip(null));

  halfNames(svg, y(0), bottom, y.domain());
}

/** Germany's price beside the neighbours', for the chosen months and the usual ones. */
export function drawPrice(box: PanelBox, rows: [string, Values][]) {
  const svg = svgIn(box, "Day-ahead price, Germany and neighbours, euros per MWh");
  const bars = rows.flatMap(([name, v]) => [
    { id: `${name}-de`, group: name, label: "Germany", value: v.priceDE ?? 0, color: INK.average },
    { id: `${name}-nb`, group: name, label: "Neighbours", value: v.priceNb ?? 0, color: INK.context },
  ]);
  const left = textWidth(svg, "Neighbours") + 10, figure = textWidth(svg, "€0000", "value") + 6;
  const x = d3.scaleLinear([0, d3.max(bars, (b) => b.value) || 1], [left, box.width - figure]);
  const each = Math.min(130, box.height / rows.length), thick = Math.min(24, (each - 44) / 2);
  const top = (i: number) => Math.floor(i / 2) * each + 18 + (i % 2) * (thick + 4);
  const g = svg.selectAll<SVGGElement, (typeof bars)[number]>("g.price").data(bars, (b) => b.id).join((enter) => {
    const g = enter.append("g").attr("class", "price");
    g.append("rect");
    g.append("text").attr("class", "tick name").attr("dy", ".35em");
    g.append("text").attr("class", "value").attr("dy", ".35em");
    return g;
  });
  const index = (b: (typeof bars)[number]) => bars.findIndex((o) => o.id === b.id);
  g.select("rect").attr("x", left).attr("y", (b) => top(index(b))).attr("height", thick).attr("width", (b) => Math.max(0, x(b.value) - left)).attr("fill", (b) => b.color);
  g.select("text.name").attr("x", 0).attr("y", (b) => top(index(b)) + thick / 2).text((b) => b.label);
  g.select("text.value").attr("x", (b) => x(b.value) + 6).attr("y", (b) => top(index(b)) + thick / 2).text((b) => `€${whole(b.value)}`);
  svg.selectAll<SVGTextElement, [string, Values]>("text.group").data(rows, (r) => r[0]).join("text").attr("class", "value group")
    .attr("x", 0).attr("y", (_, i) => i * each + 12).text((r) => r[0]);
  svg.selectAll<SVGTextElement, [string, Values]>("text.gap").data(rows, (r) => r[0]).join("text").attr("class", "tick gap")
    .attr("x", 0).attr("y", (_, i) => top(i * 2 + 1) + thick + 15)
    .text(([, v]) => {
      const gap = Math.round(v.priceDE ?? 0) - Math.round(v.priceNb ?? 0);
      return gap === 0 ? "Same price as next door" : `Germany €${Math.abs(gap)} ${gap > 0 ? "dearer" : "cheaper"} than next door`;
    });
}
