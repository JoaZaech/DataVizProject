// What changed on the low days against the days around them, one bar per year: what was made less to the left of
// zero, what was made or imported more to the right. A year's bar narrows the rest of the page to that year.
import * as d3 from "d3";
import type { PanelBox, Ui } from "../../../kit/kit";
import { euroText, signedText, type Gap } from "../model/q5";
import { GROUPS, grouped, swatch } from "./common";

export interface Column { year: string; label: string; gap: Gap } // year "" is all years

export function drawFill(box: PanelBox, columns: Column[], year: string, ui: Ui) {
  const rows = columns.map((c) => {
    const parts = GROUPS.map((g) => ({ ...g, v: c.gap.compared ? grouped(c.gap.by, g)! : 0 }));
    let less = 0, more = 0;
    // the first source of each side starts at zero, so it compares exactly across years
    const bars = [...parts].reverse().map((p) => ({ ...p, from: p.v < 0 ? (less += p.v) : (more += p.v) - p.v }));
    return { ...c, parts, bars, less, more };
  });
  const x = d3.scaleLinear([Math.min(0, d3.min(rows, (r) => r.less)!), Math.max(1, d3.max(rows, (r) => r.more)!)], [0, 100]);
  const zero = x(0);
  const rest = columns[0].gap.days - columns[0].gap.compared;

  box.el.innerHTML = `<div class="scroll gapbars">
    <div class="legend">${[...GROUPS].reverse().map((g) => `<span>${swatch(g.color)}${g.label}</span>`).join("")}</div>
    <div class="row headrow"><span></span><span class="sides"><span style="right:${100 - zero}%">← less</span><span style="left:${zero}%">more →</span></span><span>€/MWh</span></div>
    ${rows.map((r) => `<button type="button" class="row" data-year="${r.year}" aria-pressed="${r.year === year}"
      aria-label="${r.label}, ${r.gap.days} days: ${r.parts.map((p) => `${p.label} ${signedText(p.v)}`).join(", ")} GWh per day, price ${euroText(r.gap.price)}">
      <span class="name">${r.label}<small>${r.gap.days} days</small></span>
      <span class="track">${r.bars.map((p) => `<i class="${p.dark ? "dark" : ""}" style="left:${x(p.from)}%;width:${x(Math.abs(p.v)) - zero}%;background:${p.color}">${x(Math.abs(p.v)) - zero > 9 ? Math.round(Math.abs(p.v)) : ""}</i>`).join("")}<b style="left:${zero}%"></b></span>
      <span class="price">${r.gap.days ? euroText(r.gap.price) : "–"}</span>
    </button>`).join("")}
    ${rest ? `<p class="foot">${rest} low days have too few days around them to compare with.</p>` : ""}
  </div>`;
  box.el.querySelectorAll<HTMLButtonElement>("button[data-year]").forEach((b, i) => {
    const r = rows[i];
    const tip = [
      [r.label, "GWh/day"],
      ...[...r.parts].reverse().map((p) => [p.label, signedText(p.v)]),
      ["Demand", signedText(r.gap.load)],
      ["Price against days around", `${signedText(r.gap.priceChange)} €`],
    ];
    b.addEventListener("click", () => ui.set({ period: r.year === year ? "" : r.year }));
    b.addEventListener("pointermove", (e) => ui.tip(tip, e));
    b.addEventListener("pointerleave", () => ui.tip(null));
  });
}
