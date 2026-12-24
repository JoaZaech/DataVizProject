// Main chart: one signed bar per source, its change between the two 12-month daily means.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { VARS } from "../../../shared";
import { zeroDomain, type Change, type SourceId } from "../model/q3.ts";
import type { Band } from "./layout.ts";
import { level, signed } from "./format.ts";

/** What a name stands for, where the name alone does not say it: a one-column table under the name. */
const CONTENTS: Partial<Record<SourceId, string[]>> = {
  coal: ["lignite", "hard coal"],
  renewables: ["wind", "solar", "biomass", "hydro", "pumped storage", "other"],
  netImports: ["imports − exports"],
};

const NAMES = 90; // the gutter of row names
const GAP = 6;    // between a bar end and its label

export function drawChange(box: PanelBox, rows: Change[], bandsOf: Band[], ui: Ui) {
  const svg = svgIn(box, "Change in GWh/day per source, 12 months after against 12 months before 15 April 2023");
  const bottom = bandsOf[bandsOf.length - 1].bottom, top = bandsOf[0].top;
  const thick = Math.max(0, Math.min(24, 0.72 * Math.min(...bandsOf.map((b) => b.bottom - b.top))));
  const centre = (i: number) => (bandsOf[i].top + bandsOf[i].bottom) / 2;

  const row = svg.selectAll<SVGGElement, Change>("g.row").data(rows, (d) => d.id).join((enter) => {
    const g = enter.append("g").attr("class", "row").attr("tabindex", 0).attr("role", "img");
    g.append("rect").attr("class", "bar");
    g.append("text").attr("class", "name").attr("dy", ".35em");
    g.append("text").attr("class", "value").attr("dy", ".35em");
    return g;
  });
  row.attr("aria-label", (d) => `${VARS[d.id].label}: before ${level(d.before)}, after ${level(d.after)}, change ${signed(d.change)} GWh/day`);
  row.select("text.name").attr("x", 0).attr("y", (_, i) => centre(i)).text((d) => VARS[d.id].label);
  const value = row.select<SVGTextElement>("text.value");

  // Room beyond the domain's ends, so every label sits outside its bar and clear of the names.
  const domain = zeroDomain(rows.map((d) => d.change));
  const left = NAMES, right = box.width - 2;
  const fit = (unit: string) => {
    value.text((d) => (d.change === null ? "–" : `${signed(d.change)}${unit}`));
    const widths = value.nodes().map((n) => n.getComputedTextLength());
    let inLeft = 0, inRight = 0;
    for (let k = 0; k < 20; k++) {
      const per = Math.max(0, right - left - inLeft - inRight) / (domain[1] - domain[0]);
      const need = (below: boolean) => Math.max(14, ...rows.map((d, i) => {
        const v = d.change ?? 0;
        return (v < 0) === below ? widths[i] + GAP + 2 - per * (below ? v - domain[0] : domain[1] - v) : 0;
      }));
      [inLeft, inRight] = [need(true), need(false)];
    }
    return [inLeft, inRight];
  };
  let [inLeft, inRight] = fit(" GWh/day");
  // On a phone-width panel the units would leave no room for bars; the axis name and page title still carry them.
  if (right - left - inLeft - inRight < 140) [inLeft, inRight] = fit("");
  const range: [number, number] = [left + inLeft, right - inRight];
  // one tick per 55 px: the signed hundreds need more room than the kit's default allows for
  const ticks = Math.max(2, Math.min(5, Math.floor((range[1] - range[0]) / 55)));
  const x = ui.axis(svg, { id: "change", side: "bottom", base: domain, range, cross: [top, bottom], zero: true, ticks });
  svg.selectAll("text.axis-name").data([null]).join("text").attr("class", "axis-name tick")
    .attr("x", (range[0] + range[1]) / 2).attr("y", bottom + 38).attr("text-anchor", "middle").text("Change, GWh/day");

  row.raise(); // over the gridlines
  row.select("rect.bar")
    .attr("x", (d) => Math.min(x(0), x(d.change ?? 0)))
    .attr("width", (d) => Math.abs(x(d.change ?? 0) - x(0)))
    .attr("y", (_, i) => centre(i) - thick / 2)
    .attr("height", thick)
    .attr("fill", (d) => VARS[d.id].color);
  value
    .attr("x", (d) => x(d.change ?? 0) + ((d.change ?? 0) < 0 ? -GAP : GAP))
    .attr("y", (_, i) => centre(i))
    .attr("text-anchor", (d) => ((d.change ?? 0) < 0 ? "end" : "start"));

  const table = (d: Change) => [
    ["Source", "Before GWh/day", "After GWh/day", "Change GWh/day"],
    [VARS[d.id].label, level(d.before), level(d.after), signed(d.change)],
  ];
  // Bar and value label answer alike; a name lists what it holds, where that needs saying.
  row.selectAll<SVGElement, unknown>("rect.bar, text.value, text.name").on("pointermove", function (e: PointerEvent) {
    const d = d3.select<SVGGElement, Change>(this.parentNode as SVGGElement).datum();
    const holds = this.classList.contains("name") ? CONTENTS[d.id] : undefined;
    ui.tip(holds ? [[VARS[d.id].label], ...holds.map((h) => [h])] : table(d), e);
  }).on("pointerleave", () => ui.tip(null));
  row.on("focus", function (_, d) {
    const r = this.querySelector("rect.bar")!.getBoundingClientRect();
    ui.tip(table(d), { clientX: r.right, clientY: r.top });
  }).on("blur", () => ui.tip(null));
}
