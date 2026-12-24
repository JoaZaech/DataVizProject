// Drill-down: what supplied each day around one spell, as stacked areas with demand on top, and one day in figures.
import * as d3 from "d3";
import { svgIn, type PanelBox, type Ui } from "../../../kit/kit";
import { INK } from "../../../shared";
import { SOURCES, dayText, euroText, isLow, percentText, signedText, wholeText, type Day, type Def, type Levels, type Source } from "../model/q5";
import { LOW, SOURCE, swatch } from "./common";

export function drawSupply(box: PanelBox, days: Day[], def: Def, selected: string, read: (d: Day) => void, ui: Ui) {
  const svg = svgIn(box, "Electricity supply day by day in GWh, stacked by source, with demand");
  const left = 48, right = box.width - 8, top = 46, bottom = box.height - 22;
  // net exports are not supply: the stack then stands above the demand line by what was sent abroad
  const value = (d: Day, s: Source) => Math.max(0, d.gwh[s] ?? 0);
  const keys = SOURCES.filter((s) => days.some((d) => value(d, s) > 0));
  const stack = d3.stack<Day, Source>().keys(keys).value(value)(days);
  const half = 43_200_000;
  const x = ui.axis(svg, { id: "when", side: "bottom", base: [days[0].time - half, days.at(-1)!.time + half], range: [left, right], cross: [top, bottom], time: true, ticks: 8 });
  const max = d3.max(days, (d) => Math.max(d.load, d3.sum(keys, (s) => value(d, s))))!;
  const y = ui.axis(svg, { id: "gwh", side: "left", base: [0, max], range: [bottom, top], cross: [left, right], zero: true, ticks: 6 });

  svg.selectAll<SVGPathElement, (typeof stack)[number]>("path.part").data(stack, (s) => s.key).join("path").attr("class", "part")
    .attr("fill", (s) => SOURCE[s.key].color)
    .attr("d", d3.area<d3.SeriesPoint<Day>>().curve(d3.curveMonotoneX).x((p) => x(p.data.time)).y0((p) => y(p[0])).y1((p) => y(p[1])));
  svg.selectAll("path.load").data([days]).join("path").attr("class", "load").raise().attr("fill", "none").attr("stroke", INK.average).attr("stroke-width", 2.5)
    .attr("d", d3.line<Day>().curve(d3.curveMonotoneX).x((d) => x(d.time)).y((d) => y(d.load)));

  // low days are marked above the plot, never over the areas
  const low = days.filter((d) => isLow(d, def));
  const step = x(86_400_000) - x(0);
  svg.selectAll("rect.lowday").data(low, (d) => (d as Day).id).join("rect").attr("class", "lowday")
    .attr("x", (d) => x(d.time - half) + 1).attr("width", Math.max(1, step - 2)).attr("y", top - 10).attr("height", 6).style("fill", LOW);
  svg.selectAll("text.lowname").data([null]).join("text").attr("class", "lowname tick").attr("x", left).attr("y", top - 16).text("▬ Low days     ━ Demand (grid load)");

  const legend = keys.map((s) => `<span>${swatch(SOURCE[s].color)}${SOURCE[s].label}</span>`).join("");
  d3.select(box.el).selectAll("div.legend").data([null]).join("div").attr("class", "legend").html(legend);

  const cursor = svg.selectAll<SVGLineElement, null>("line.cursor").data([null]).join("line").attr("class", "cursor").attr("y1", top - 4).attr("y2", bottom).raise();
  let at = Math.max(0, days.findIndex((d) => d.id === selected));
  const show = (i: number) => {
    at = Math.max(0, Math.min(days.length - 1, i));
    cursor.attr("x1", x(days[at].time)).attr("x2", x(days[at].time));
    hit.attr("aria-valuenow", at).attr("aria-valuetext", dayText(days[at].time));
    read(days[at]);
  };
  const nearest = (e: MouseEvent) => d3.leastIndex(days, (d) => Math.abs(x(d.time) - d3.pointer(e, svg.node())[0]))!;
  const hit = svg.selectAll<SVGRectElement, null>("rect.hit").data([null]).join("rect").attr("class", "hit").raise()
    .attr("x", left).attr("y", top - 12).attr("width", Math.max(0, right - left)).attr("height", Math.max(0, bottom - top + 12))
    .attr("fill", "transparent").attr("tabindex", 0).attr("role", "slider").attr("aria-label", "Day: arrows move, Enter opens it")
    .attr("aria-valuemin", 0).attr("aria-valuemax", days.length - 1);
  const chosen = at;
  hit.on("pointermove", (e: PointerEvent) => show(nearest(e)))
    .on("pointerleave", () => show(chosen))
    .on("click", (e: MouseEvent) => { const d = days[nearest(e)]; if (d.id !== selected) ui.set({ selected: d.id }); })
    .on("keydown", (e: KeyboardEvent) => {
      const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (k) show(at + k);
      else if (e.key === "Enter" && days[at].id !== selected) ui.set({ selected: days[at].id });
      else return;
      e.preventDefault();
    });
  show(at);
}

/** One day beside the average of the days around it that are not low. */
export function drawCard(box: PanelBox, d: Day, base: Levels | null, def: Def) {
  const change = (a: number | null, b: number | null | undefined) => (a === null || b === null || b === undefined ? "–" : signedText(a - b));
  const row = (label: string, a: number | null, b: number | null | undefined, color = "", cls = "") =>
    `<tr class="${cls}"><th scope="row">${color ? swatch(color) : ""}${label}</th><td>${wholeText(a)}</td><td>${b === undefined || b === null ? "–" : wholeText(b)}</td><td>${change(a, b)}</td></tr>`;
  box.el.innerHTML = `<div class="scroll">
    <p class="head"><strong>${dayText(d.time)}</strong> <span>${isLow(d, def) ? "Low day" : "Not a low day"}</span></p>
    <p>Wind ${percentText(d.wind)} % · solar ${percentText(d.sun)} % of demand<br>Day-ahead price <strong>${euroText(d.price)}/MWh</strong>${base ? `, usually ${euroText(base.price)}` : ""}</p>
    <table class="card">
      <thead><tr><th>GWh</th><th scope="col">This day</th><th scope="col">Usual</th><th scope="col">Change</th></tr></thead>
      <tbody>
        ${SOURCES.filter((s) => Math.abs(d.gwh[s] ?? 0) >= 1 || Math.abs(base?.gwh[s] ?? 0) >= 1).map((s) => row(SOURCE[s].label, d.gwh[s], base?.gwh[s], SOURCE[s].color)).join("")}
        ${row("Demand", d.load, base?.load, "", "sum")}
      </tbody>
    </table>
    <p class="foot">Usual: average of the days within 45 days that are not low. Net imports below zero are exports.</p>
  </div>`;
}
