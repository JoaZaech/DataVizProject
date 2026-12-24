// Every day's price against the chosen factor, one frame per year on shared scales.
import * as d3 from "d3";
import { plot, svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import type { Analysis, FactorId, Row } from "../model/q2";
import { LEFT, RIGHT, amount, dayName, layer } from "./common";

const GAP = 30; // room for the end labels of neighbouring x axes

export function drawScatter(box: PanelBox, a: Analysis, chosen: FactorId, ui: Ui) {
  const c = a.correlations.find((o) => o.id === chosen)!;
  const svg = svgIn(box, `Daily price against ${c.label}, one frame per year`);
  const left = LEFT, right = box.width - RIGHT, top = 20, bottom = box.height - 24;
  const rows = a.rows.filter((r) => Number.isFinite(r.price) && Number.isFinite(r[chosen]));
  const y = ui.axis(svg, { id: "dayPrice", side: "left", base: d3.extent([0, ...rows.map((r) => r.price)]) as [number, number], range: [bottom, top], cross: [left, right], zero: true, ticks: 5 });
  const values = d3.extent(rows, (r) => r[chosen]) as [number, number];
  const byYear = d3.groups(rows, (r) => new Date(r.t).getUTCFullYear());
  const width = (right - left - GAP * (byYear.length - 1)) / byYear.length;

  byYear.forEach(([year, days], i) => {
    const x0 = left + i * (width + GAP), x1 = x0 + width;
    const x = ui.axis(svg, { id: "factor", key: String(year), side: "bottom", base: [Math.min(0, values[0]), values[1]], range: [x0, x1], cross: [top, bottom], ticks: width < 170 ? 2 : 3 });
    const dots = plot(svg, `year${year}`, [x0 - 3, x1 + 3], [top - 3, bottom + 3]);
    dots.selectAll("circle.day").data(days, (d: any) => d.t).join("circle").attr("class", "day")
      .attr("r", 2).attr("cx", (d) => x(d[chosen])).attr("cy", (d) => y(d.price)).style("fill", INK.average).style("fill-opacity", 0.35);

    svg.selectAll(`text.year${year}`).data([null]).join("text").attr("class", `year${year}`).attr("x", x0).attr("y", 12)
      .style("fill", "var(--head)").style("font-weight", "600").text(year)
      .selectAll("tspan").data([c.years.find((v) => v.year === year)!.r]).join("tspan").attr("dx", 6).style("font-weight", "400")
      .text((r) => `r = ${r < 0 ? "−" : ""}${Math.abs(r).toFixed(2)}`);

    // hover reads the nearest day
    const near = d3.Delaunay.from(days, (d) => x(d[chosen]), (d) => y(d.price));
    const ring = layer(svg, `ring${year}`).style("pointer-events", "none");
    const clear = () => { ring.selectAll("*").remove(); ui.tip(null); };
    svg.selectAll(`rect.hit${year}`).data([null]).join("rect").attr("class", `hit${year}`).attr("fill", "transparent")
      .attr("x", x0).attr("y", top).attr("width", Math.max(0, width)).attr("height", Math.max(0, bottom - top))
      .on("pointermove pointerdown", (e: PointerEvent) => {
        const d: Row = days[near.find(...d3.pointer(e, svg.node()))];
        ring.selectAll("circle").data([d]).join("circle").attr("r", 4).attr("cx", x(d[chosen])).attr("cy", y(d.price))
          .style("fill", "none").style("stroke", INK.average).style("stroke-width", "2px");
        ui.tip([["Date", `${c.label} GWh/day`, "€/MWh"], [dayName(new Date(d.t)), amount(d[chosen]), amount(d.price)]], e);
      })
      .on("pointerleave", clear);
    ring.raise();
  });
}
