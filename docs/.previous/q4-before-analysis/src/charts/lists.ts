// Imports, exports and net by neighbour for the selected year: one ranked bar list each, all at one length per TWh.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { VARS } from "../../../shared";
import { ranked, type Measure, type Partner } from "../model/q4.ts";
import { signed, twh } from "./format.ts";
import { side, textWidth, type Svg } from "./parts.ts";

type Range = [number, number];
const MEASURES: Measure[] = ["imports", "exports", "net"];
const LABEL = { imports: "Imports", exports: "Exports", net: "Net balance" };

interface Frame { svg: Svg; box: PanelBox; data: Range; nice: Range; label: number; names: number }

/** The most pixels per TWh at which the axis and the labels at both bar ends stay inside the panel. */
function fit({ box, data: [lo, hi], nice: [from, to], label, names }: Frame) {
  const most = (span: number, room: number) => {
    const spare = lo - from; // TWh the axis already leaves below the smallest value
    if (lo >= 0 || (room / span) * spare >= label + 4) return room / span;
    return (room - label - 4) / (span - spare);
  };
  return Math.min(most(to - from, box.width - names - 8), most(hi - from, box.width - names - label - 4));
}

export function drawLists(boxes: Record<Measure, PanelBox>, list: Partner[], extents: { gross: Range; net: Range }, period: string, ui: Ui) {
  const frames = MEASURES.map((key): Frame => {
    const svg = svgIn(boxes[key], `${LABEL[key]} by neighbour in ${period}, TWh`);
    const data = key === "net" ? extents.net : extents.gross;
    const widest = key === "net" ? d3.max(data, (v) => textWidth(svg, `${signed(v)} TWh`))! : textWidth(svg, `${twh(data[1])} TWh`);
    return {
      svg, box: boxes[key], data,
      nice: d3.scaleLinear().domain(data).nice(5).domain() as Range, // the kit rounds the axis the same way
      label: widest,
      names: d3.max(list, (p) => textWidth(svg, p.name))! + 8,
    };
  });
  const perTwh = Math.max(0.2, d3.min(frames, fit)!);

  frames.forEach(({ svg, box, data, nice, label, names }, i) => {
    const key = MEASURES[i];
    const bottom = box.height - 22, row = bottom / list.length, thick = Math.min(row * 0.7, 18);
    const zeroAt = names + Math.max(0, data[0] < 0 ? label + 4 - (data[0] - nice[0]) * perTwh : 0);
    const x = ui.axis(svg, {
      id: key === "net" ? "net" : "gross", side: "bottom", key, base: nice,
      range: [zeroAt, zeroAt + (nice[1] - nice[0]) * perTwh], cross: [0, bottom], zero: key === "net",
    });
    const value = (p: Partner) => p[key];
    const text = (p: Partner) => `${key === "net" ? signed(p.net) : twh(value(p))} TWh`;

    const rows = svg.selectAll<SVGGElement, Partner>("g.row").data(ranked(list, key), (p) => p.name).join((enter) => {
      const g = enter.append("g").attr("class", "row").attr("data-item", (p) => p.name);
      g.append("rect").attr("class", "slot").attr("fill", "transparent");
      g.append("text").attr("class", "name").attr("dy", ".35em");
      g.append("g").attr("class", "bar").append("rect");
      g.append("text").attr("class", "figure").attr("dy", ".35em");
      return g;
    });
    // Position by the ranking, not by node order: a row keeps its node, so it travels to its new place.
    const order = ranked(list, key).map((p) => p.name);
    rows.attr("transform", (p) => `translate(0,${order.indexOf(p.name) * row})`)
      .on("pointerenter", (_, p) => ui.echo(p.name))
      .on("pointerleave", () => ui.echo(null));
    rows.select("rect.slot").attr("x", 0).attr("y", 0).attr("width", box.width).attr("height", row);
    rows.select("text.name").attr("x", 0).attr("y", row / 2).text((p) => p.name);
    rows.select(".bar rect")
      .attr("x", (p) => Math.min(x(0), x(value(p)))).attr("width", (p) => Math.abs(x(value(p)) - x(0)))
      .attr("y", (row - thick) / 2).attr("height", thick)
      .attr("fill", (p) => (key === "net" ? side(p.net) : VARS[key].color));
    rows.select("text.figure")
      .attr("x", (p) => x(value(p)) + (value(p) < 0 ? -4 : 4)).attr("y", row / 2)
      .attr("text-anchor", (p) => (value(p) < 0 ? "end" : "start"))
      .text(text);
  });
}
