import { page } from "../../kit/kit";
import { entry } from "../../shared";
import { drawLists } from "./charts/lists.ts";
import { drawMonthly } from "./charts/monthly.ts";
import { drawYearly } from "./charts/yearly.ts";
import { loadRows } from "./data.ts";
import { listExtents, monthly, partners, yearly } from "./model/q4.ts";
import "./style.css"; // after the kit's, so its few overrides win

const rows = loadRows();
const years = yearly(rows);
const months = monthly(rows);
const extents = listExtents(rows);
const byYear = new Map(years.map((y) => [y.year, partners(rows, y.year)]));
const latest = String(years[years.length - 1].year);

const choose = (year: number) => ui.set({ selected: String(year) }); // not ui.select: a second click must not clear it

const ui = page({
  title: "Electricity trade with neighbours",
  unit: "TWh",
  legend: [entry("exports"), entry("imports")],
  panels: [
    { id: "yearly", title: "Net balance by year", unit: "TWh per year" },
    { id: "monthly", title: "Net balance by month", unit: "TWh per month" },
    { id: "imports", title: (s) => `Imports ${s.selected}`, unit: "TWh" },
    { id: "exports", title: (s) => `Exports ${s.selected}`, unit: "TWh" },
    { id: "net", title: (s) => `Net balance ${s.selected}`, unit: "TWh" },
  ],
  layout: {
    areas: ["legend legend legend", "yearly monthly monthly", "imports exports net"],
    columns: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.6fr)",
    rows: "auto minmax(240px, 1fr) minmax(300px, 1.2fr)",
  },
  selected: latest,
  note: "Source: SMARD",
  draw(state, panels) {
    const year = Number(state.selected);
    drawYearly(panels.yearly, years, year, ui, choose);
    drawMonthly(panels.monthly, months, year, ui, choose);
    drawLists({ imports: panels.imports, exports: panels.exports, net: panels.net }, byYear.get(year)!, extents, year, ui);
  },
});

// The legend is a key only (docs/encoding/q4.md): hue means direction, so no entry switches off.
for (const button of document.querySelectorAll(".k-legend .k-item")) {
  const key = document.createElement("span");
  key.className = button.className;
  key.append(...button.childNodes);
  button.replaceWith(key);
}
