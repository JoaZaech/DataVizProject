// What changed on the low days against the days around them: one row per source, one column per year. A bar matrix
// in a plain table, so every number can be read and a year can be picked for the rest of the page.
import * as d3 from "d3";
import type { PanelBox, Ui } from "../../../kit/kit";
import { FILLERS, euroText, signedText, wholeText, type Gap, type Source } from "../model/q5";
import { SOURCE, swatch } from "./common";

export interface Column { year: string; label: string; gap: Gap } // year "" is all years

export function drawFill(box: PanelBox, columns: Column[], year: string, ui: Ui) {
  const all = columns[0].gap;
  // one scale for every bar, so sources and years compare
  const values = columns.flatMap(({ gap }) => [gap.by.wind, gap.by.solar, gap.load, ...FILLERS.map((s) => gap.by[s])]);
  const x = d3.scaleLinear([Math.min(0, d3.min(values) ?? 0), Math.max(1, d3.max(values) ?? 1)], [0, 100]);
  const cell = (v: number, color: string, empty: boolean) => empty ? "<td>–</td>" :
    `<td><span class="cell"><span class="track"><i style="left:${x(Math.min(0, v))}%;width:${Math.abs(x(v) - x(0))}%;background:${color}"></i><b style="left:${x(0)}%"></b></span><span class="n">${signedText(v)}</span></span></td>`;
  const row = (label: string, color: string, value: (g: Gap) => number) =>
    `<tr><th scope="row">${swatch(color)}${label}</th>${columns.map((c) => cell(value(c.gap), color, !c.gap.compared)).join("")}</tr>`;
  const figures = (cls: string, label: string, text: (g: Gap) => string) =>
    `<tr class="${cls}"><th scope="row">${label}</th>${columns.map((c) => `<td>${c.gap.compared ? text(c.gap) : "–"}</td>`).join("")}</tr>`;
  const head = (label: string) => `<tr class="group"><th scope="rowgroup" colspan="${columns.length + 1}">${label}</th></tr>`;
  const source = (s: Source) => row(SOURCE[s].label, SOURCE[s].color, (g) => g.by[s]);
  // nuclear and the small rest only get a row when they moved
  const moved = FILLERS.filter((s) => columns.some((c) => Math.abs(c.gap.by[s]) >= 2));
  const rest = all.days - all.compared;

  box.el.innerHTML = `<div class="scroll"><table class="fill">
    <thead><tr><th></th>${columns.map((c) => `<th scope="col"><button type="button" data-year="${c.year}" aria-pressed="${c.year === year}">${c.label}<small>${c.gap.days} days</small></button></th>`).join("")}</tr></thead>
    <tbody>
      ${head("Wind, solar and demand")}
      ${source("wind")}${source("solar")}${row("Demand", "var(--strong)", (g) => g.load)}
      ${figures("sum", "Gap to fill", (g) => wholeText(g.open))}
      ${head("Everything else")}
      ${moved.map(source).join("")}
      ${figures("sum", "Filled by these", (g) => wholeText(g.filled))}
      ${head("Day-ahead price, €/MWh")}
      ${figures("", "On low days", (g) => euroText(g.price))}
      ${figures("", "Against days around", (g) => signedText(g.priceChange))}
    </tbody>
  </table></div>
  ${rest ? `<p class="foot">${rest} low days have too few days around them to compare with.</p>` : ""}`;
  box.el.querySelectorAll<HTMLButtonElement>("button[data-year]").forEach((b) =>
    b.addEventListener("click", () => ui.set({ period: b.dataset.year! === year ? "" : b.dataset.year! })));
}
