// What moves together: the lower half of a correlation matrix, and one pair said in words. Every day of the year
// counts, not only low ones, each compared with the days around it.
import * as d3 from "d3";
import type { PanelBox, Ui } from "../../../kit/kit";
import { LINKS, strength, type Link } from "../model/q5";

const NAME: Record<Link, [label: string, inText: string]> = {
  wind: ["Wind", "wind"], solar: ["Solar", "solar"], demand: ["Demand", "demand"], imports: ["Net imports", "net imports"],
  gas: ["Gas", "gas"], coal: ["Coal", "coal"], price: ["Price", "price"],
};
// blue: one goes up while the other goes down; orange: both go up together
const shade = d3.scaleLinear<string>([-1, 0, 1], ["#2F6690", "#F4F2EF", "#C4551C"]).interpolate(d3.interpolateLab);

export function sentence(a: Link, b: Link, r: number) {
  if (strength(r) === "no") return `${NAME[a][0]} and ${NAME[b][1]} hardly move together.`;
  return `When ${NAME[a][1]} is higher than usual, ${NAME[b][1]} ${b === "imports" ? "are" : "is"} usually ${r > 0 ? "higher" : "lower"}. A ${strength(r)} link.`
    .replace("When net imports is", "When net imports are");
}

export function drawLinks(box: PanelBox, matrix: number[][], years: number[], year: string, ui: Ui) {
  const cols = LINKS.slice(0, -1), rows = LINKS.slice(1);
  box.el.innerHTML = `<div class="links">
    <div class="years" role="group" aria-label="Year">${["", ...years.map(String)].map((y) => `<button type="button" data-year="${y}" aria-pressed="${y === year}">${y || "All years"}</button>`).join("")}</div>
    <div class="matrix">${rows.map((row, i) => `<span class="name">${NAME[row][0]}</span>${cols.map((col, j) => (j > i ? "<span></span>" :
      `<button type="button" class="cell${Math.abs(matrix[i + 1][j]) > 0.5 ? " deep" : ""}" data-a="${col}" data-b="${row}" style="background:${shade(matrix[i + 1][j])}" aria-label="${sentence(col, row, matrix[i + 1][j])}">${Math.round(matrix[i + 1][j] * 10) ? d3.format("+.1f")(matrix[i + 1][j]) : "0.0"}</button>`)).join("")}`).join("")}
      <span></span>${cols.map((c) => `<span class="col">${NAME[c][0]}</span>`).join("")}</div>
    <p class="say" aria-live="polite"></p>
    <p class="foot"><i style="background:${shade(-1)}"></i>−1 move opposite <i style="background:${shade(0)}"></i>0 no link <i style="background:${shade(1)}"></i>+1 move together · all days, each against the two weeks either side · a link is not proof of a cause</p>
  </div>`;
  const say = box.el.querySelector<HTMLElement>(".say")!;
  const cells = [...box.el.querySelectorAll<HTMLButtonElement>("button.cell")];
  const show = (cell: HTMLButtonElement) => {
    for (const c of cells) c.classList.toggle("on", c === cell);
    say.textContent = cell.getAttribute("aria-label");
  };
  for (const c of cells) for (const on of ["pointerenter", "focus", "click"]) c.addEventListener(on, () => show(c));
  show(cells.find((c) => c.dataset.a === "wind" && c.dataset.b === "price")!);
  box.el.querySelectorAll<HTMLButtonElement>("button[data-year]").forEach((b) => b.addEventListener("click", () => ui.set({ period: b.dataset.year! })));
}
