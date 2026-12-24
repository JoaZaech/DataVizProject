// Every spell of low days under the current definition: the list the reader drills from.
import * as d3 from "d3";
import type { PanelBox, Ui } from "../../../kit/kit";
import { percentText, rangeText, wholeText, type Spell } from "../model/q5";

export type Sort = "peak" | "days" | "first";
const HEAD: { key: Sort; label: string }[] = [{ key: "first", label: "Dates" }, { key: "days", label: "Days" }, { key: "peak", label: "Peak €/MWh" }];

export function drawSpells(box: PanelBox, spells: Spell[], sort: Sort, resort: (s: Sort) => void, ui: Ui) {
  const list = d3.sort(spells, (a, b) => b[sort] - a[sort] || a.first - b.first);
  box.el.innerHTML = list.length ? `<div class="scroll"><table class="spells">
    <thead><tr>${HEAD.map((h) => `<th scope="col" aria-sort="${h.key === sort ? "descending" : "none"}"><button type="button" data-sort="${h.key}">${h.label}${h.key === sort ? " ↓" : ""}</button></th>`).join("")}</tr></thead>
    <tbody>${list.map((s) => `<tr data-id="${s.id}" tabindex="0" title="Wind ${percentText(s.wind)} %, solar ${percentText(s.sun)} % of demand" aria-label="${rangeText(s.first, s.last)}, open day by day">
      <td>${rangeText(s.first, s.last)}</td><td>${s.days}</td><td>${wholeText(s.peak)}</td></tr>`).join("")}</tbody>
  </table></div>` : `<p class="foot">No day is under these thresholds. Raise them.</p>`;
  box.el.querySelectorAll<HTMLButtonElement>("button[data-sort]").forEach((b) => b.addEventListener("click", () => resort(b.dataset.sort as Sort)));
  box.el.querySelectorAll<HTMLTableRowElement>("tr[data-id]").forEach((tr) => {
    const id = tr.dataset.id!;
    tr.addEventListener("click", () => ui.select(id));
    tr.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ui.select(id); } });
    tr.addEventListener("pointerenter", () => ui.echo(id));
    tr.addEventListener("pointerleave", () => ui.echo(null));
  });
}
