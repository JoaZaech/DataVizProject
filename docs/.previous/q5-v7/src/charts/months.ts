// The months that had low days, in time order unless the reader sorts them: the list the reader drills from.
import * as d3 from "d3";
import type { PanelBox, Ui } from "../../../kit/kit";
import { monthText, wholeText, type Month } from "../model/q5";

export type Sort = "first" | "days" | "peak";
const HEAD: { key: Sort; label: string }[] = [{ key: "first", label: "Month" }, { key: "days", label: "Low days" }, { key: "peak", label: "Peak €/MWh" }];

export function drawMonths(box: PanelBox, months: Month[], sort: Sort, resort: (s: Sort) => void, ui: Ui) {
  const list = d3.sort(months, (a, b) => (sort === "first" ? 0 : b[sort] - a[sort]) || a.first - b.first);
  box.el.innerHTML = list.length ? `<div class="scroll"><table class="months">
    <thead><tr>${HEAD.map((h) => `<th scope="col" aria-sort="${h.key !== sort ? "none" : sort === "first" ? "ascending" : "descending"}"><button type="button" data-sort="${h.key}">${h.label}${h.key === sort ? (sort === "first" ? " ↑" : " ↓") : ""}</button></th>`).join("")}</tr></thead>
    <tbody>${list.map((m) => `<tr data-id="${m.id}" tabindex="0" aria-label="${monthText(m.first)}, open day by day">
      <td>${monthText(m.first)}</td><td>${m.days}</td><td>${wholeText(m.peak)}</td></tr>`).join("")}</tbody>
  </table></div>` : `<p class="foot">No day is under these thresholds. Raise them.</p>`;
  box.el.querySelectorAll<HTMLButtonElement>("button[data-sort]").forEach((b) => b.addEventListener("click", () => resort(b.dataset.sort as Sort)));
  box.el.querySelectorAll<HTMLTableRowElement>("tr[data-id]").forEach((tr) => {
    tr.addEventListener("click", () => ui.select(tr.dataset.id!));
    tr.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ui.select(tr.dataset.id!); } });
  });
}
