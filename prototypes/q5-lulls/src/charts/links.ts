// The lower half of a correlation matrix. Every day counts, not only low ones, each compared with the days around it.
import * as d3 from "d3";
import type { PanelBox, Ui } from "../../../kit/kit";
import { LINKS, type Link } from "../model/q5";

const NAME: Record<Link, string> = {
  wind: "Wind", solar: "Solar", demand: "Demand", imports: "Net imports", gas: "Gas", coal: "Coal", price: "Price",
};
// blue: one goes up while the other goes down; orange: both go up together
const shade = d3.scaleLinear<string>([-1, 0, 1], ["#2F6690", "#F4F2EF", "#C4551C"]).interpolate(d3.interpolateLab);

const value = (r: number) => (Math.round(r * 10) ? d3.format("+.1f")(r) : "0.0");

export function drawLinks(box: PanelBox, matrix: number[][], years: number[], year: string, ui: Ui) {
  const cols = LINKS.slice(0, -1), rows = LINKS.slice(1);
  box.el.innerHTML = `<div class="links">
    <div class="years" role="group" aria-label="Year">${["", ...years.map(String)].map((y) => `<button type="button" data-year="${y}" aria-pressed="${y === year}">${y || "All years"}</button>`).join("")}</div>
    <div class="matrix">${rows.map((row, i) => `<span class="name">${NAME[row]}</span>${cols.map((col, j) => (j > i ? "<span></span>" :
      `<span class="cell${Math.abs(matrix[i + 1][j]) > 0.5 ? " deep" : ""}" role="img" style="background:${shade(matrix[i + 1][j])}" aria-label="${NAME[row]} and ${NAME[col]}: ${value(matrix[i + 1][j])}">${value(matrix[i + 1][j])}</span>`)).join("")}`).join("")}
      <span></span>${cols.map((c) => `<span class="col">${NAME[c]}</span>`).join("")}</div>
    <p class="foot"><i style="background:${shade(-1)}"></i>−1 <i style="background:${shade(0)}"></i>0 <i style="background:${shade(1)}"></i>+1</p>
  </div>`;
  box.el.querySelectorAll<HTMLButtonElement>("button[data-year]").forEach((b) => b.addEventListener("click", () => ui.set({ period: b.dataset.year! })));
}
