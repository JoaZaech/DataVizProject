// The live breakdown of whatever is pointed at: a day, a month, or else the whole crisis. Its price, what moved it
// against a base, what it cost, and where the imports came from.
import * as d3 from "d3";
import type { PanelBox } from "../../../kit/kit";
import { INK, VARS } from "../../../shared";
import { COUNTRIES, breakdown, means, sensitivity, type Analysis, type Row, type Step } from "../model/q2";
import { amount, euro, monthName, signed } from "./common";

export interface Subject {
  title: string;
  kind: string;      // what the period is, in a word or two
  days: Row[];
  base: Row[];
  baseName: string;
  beta: number;
  above: number | null; // the line, to count the days above it
  extra?: number;       // € billion paid for demand above the base price
  back?: () => void;    // shown when the reader can return to the whole crisis
}

const NAMES: Record<Step["key"], (d: number) => string> = {
  demand: (d) => `Demand ${d < 0 ? "lower" : "higher"}`,
  windsolar: (d) => `${d < 0 ? "Less" : "More"} wind + solar`,
  nuclear: (d) => `${d < 0 ? "Less" : "More"} nuclear`,
  rest: () => "Not explained by these",
};

export function drawPanel(box: PanelBox, a: Analysis, s: Subject) {
  const root = d3.select(box.el).selectAll<HTMLDivElement, null>("div.q-break").data([null]).join("div").attr("class", "q-break");
  const now = means(s.days), was = means(s.base), b = breakdown(s.days, s.base, s.beta);
  const part = (name: string) => root.selectAll<HTMLDivElement, null>(`div.${name}`).data([null]).join("div").attr("class", name);

  const head = part("head");
  head.selectAll("h2").data([s.title]).join("h2").text((d) => d);
  head.selectAll("p.kind").data([s.kind]).join("p").attr("class", "kind").text((d) => d);
  head.selectAll("button").data(s.back ? [s.back] : []).join("button").text("Whole crisis").on("click", (_, go) => go());
  const price = part("price");
  price.selectAll("strong").data([`${euro(b.to)}`]).join("strong").text((d) => d);
  price.selectAll("span").data([`/MWh · ${s.baseName}: ${euro(b.from)}`]).join("span").text((d) => d);

  // ---- what moved the price: one row per step, each drawn from where the one above ended --------------------------
  part("caption").text(`What moved it from ${s.baseName}, €/MWh`);
  let level = b.from;
  const rows = [
    { name: s.baseName, calc: "", from: 0, to: b.from, value: amount(b.from), total: true },
    ...b.steps.map((step) => {
      const from = level;
      level += step.euro;
      return {
        name: NAMES[step.key](step.gwh ?? 0), from, to: level, value: signed(step.euro), total: false,
        calc: step.gwh === null ? (s.kind === "One day" ? "" : "fuel, CO₂ and more: not in data") : `${signed(step.gwh)} GWh/day × €${b.beta.toFixed(2)}`,
      };
    }),
    { name: s.title, calc: "", from: 0, to: b.to, value: amount(b.to), total: true },
  ];
  const width = box.width, ROW = 32;
  const extent = d3.extent(rows.flatMap((r) => [r.from, r.to, 0])) as [number, number];
  const x = d3.scaleLinear(extent, [4, width - 46]); // the values keep the right edge
  const svg = part("steps").selectAll<SVGSVGElement, null>("svg").data([null]).join("svg").attr("width", width).attr("height", rows.length * ROW)
    .attr("role", "img").attr("aria-label", rows.map((r) => `${r.name} ${r.value}`).join(", "));
  const item = svg.selectAll<SVGGElement, (typeof rows)[number]>("g").data(rows).join((enter) => {
    const g = enter.append("g");
    g.append("text").attr("class", "name");
    g.append("text").attr("class", "value").attr("text-anchor", "end");
    g.append("line").attr("class", "span");
    g.append("circle");
    return g;
  }).attr("transform", (_, i) => `translate(0,${i * ROW})`);
  const name = item.select<SVGTextElement>("text.name").attr("x", 0).attr("y", 12);
  name.selectAll("tspan").data((r) => [r.name, r.calc]).join("tspan").attr("dx", (_, i) => (i ? 8 : 0))
    .style("fill", (_, i) => (i ? "var(--muted)" : "var(--head)")).style("font-size", (_, i) => (i ? "11px" : "12px")).text((d) => d);
  name.style("font-weight", (r) => (r.total ? "600" : "400"));
  item.select("text.value").attr("x", width - 2).attr("y", 12).style("fill", "var(--head)").style("font-weight", "600").text((r) => r.value);
  item.select("line.span").attr("x1", (r) => x(r.from)).attr("x2", (r) => x(r.to)).attr("y1", 21).attr("y2", 21)
    .style("stroke", (r) => (r.total ? INK.average : "var(--muted)")).style("stroke-width", "4px");
  item.select("circle").attr("cx", (r) => x(r.to)).attr("cy", 21).attr("r", 4).style("fill", INK.average);
  // ---- money and trade, against the same base ----------------------------------------------------------------
  const lines: string[][] = [
    ["", s.kind === "One day" ? "This day" : s.extra === undefined ? s.title : "Crisis", s.kind === "One day" ? "Month avg." : s.baseName],
    ["Demand cost, €M/day", amount(now.demandValue), amount(was.demandValue)],
    ["Imports, GWh/day", amount(now.imports), amount(was.imports)],
    ["Imports cost, €M/day", amount(now.importValue), amount(was.importValue)],
    ["Exports, GWh/day", amount(now.exports), amount(was.exports)],
    ["Exports earned, €M/day", amount(now.exportValue), amount(was.exportValue)],
    ["Neighbours’ price, €/MWh", amount(now.neighbours), amount(was.neighbours)],
    ...(s.days.length > 1 ? [["Price rise per extra GWh, €", sensitivity(s.days).toFixed(2), sensitivity(s.base).toFixed(2)]] : []),
    ...(s.above === null ? [] : [["Days above the line", `${s.days.filter((d) => d.price > s.above!).length} of ${s.days.length}`, `${s.base.filter((d) => d.price > s.above!).length} of ${s.base.length}`]]),
  ];
  part("money").selectAll("table").data([null]).join("table").attr("class", "q-facts")
    .selectAll("tr").data(lines).join("tr").attr("class", (_, i) => (i ? "" : "years"))
    .selectAll("td").data((l) => l).join("td").text((d) => d);
  part("extra").text(s.extra === undefined ? "" : `Demand cost about €${amount(s.extra)} billion more than at the ${s.baseName} price.`);

  const top = d3.sort(COUNTRIES.map((c) => ({ c, v: now[c] })), (d) => -d.v).slice(0, 3);
  part("from").text(`Most imports from: ${top.map((d) => `${d.c} ${amount(d.v)}`).join(" · ")} GWh/day`).style("border-color", VARS.imports.color);
}
