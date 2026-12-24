import * as d3 from "d3";
import { page, type PanelBox, type State } from "../../kit/kit";
import { entry } from "../../shared";
import { drawBands, drawFigures } from "./charts/breakdown.ts";
import { drawLists } from "./charts/lists.ts";
import { drawMonthly } from "./charts/monthly.ts";
import { drawPrice, drawSupply } from "./charts/supply.ts";
import { drawYearly } from "./charts/yearly.ts";
import { loadDays, loadRows } from "./data.ts";
import { bands, byBand, course, figures, monthsIn, periodName, within, windowPartners, type Factors, type Range } from "./model/analysis.ts";
import { extentsOf, monthly, partnersOf, yearly } from "./model/q4.ts";
import "./style.css"; // after the kit's, so its few overrides win

const rows = loadRows(), days = loadDays();
const years = yearly(rows);
const months = monthly(rows);
const ids = months.map((m) => m.id);
const data: Range = [ids[0], ids[ids.length - 1]];
const latest: Range = [`${years[years.length - 1].year}-01`, data[1]];
const bandList = bands(days);
const extents = new Map<number, ReturnType<typeof extentsOf>>(); // by window length

/** The one selection both views share: a run of months. */
const period = (s: State): Range => (s.period ? (s.period.split(":") as Range) : latest);
const named = (s: State) => periodName(period(s));
const choose = ([from, to]: Range) => ui.set({ period: `${from}:${to}` });
const chooseYear = (year: number) => choose([`${year}-01`, `${year}-12`]);

const OVERVIEW = ["yearly", "monthly", "imports", "exports", "net"];
const ANALYSIS = ["figures", "timeline", "supply", "price", "gap", "wind", "demand"];
const AUTO = ["figures", "gap", "wind", "demand"]; // HTML that grows with its content: no height before it is drawn
const TABLES: [string, Factors, string][] = [
  ["gap", "gap", "German price vs neighbours"],
  ["wind", "windSolar", "Wind + solar, GWh a day"],
  ["demand", "demand", "Demand, GWh a day"],
];

const ui = page({
  title: "Electricity trade with neighbours",
  unit: "TWh",
  legend: [entry("exports"), entry("imports")],
  panels: [
    { id: "yearly", title: "Net balance by year", unit: "TWh per year" },
    { id: "monthly", title: "Net balance by month", unit: "TWh per month · drag to choose months" },
    { id: "imports", title: (s) => `Imports ${named(s)}`, unit: "TWh" },
    { id: "exports", title: (s) => `Exports ${named(s)}`, unit: "TWh" },
    { id: "net", title: (s) => `Net balance ${named(s)}`, unit: "TWh" },
    { id: "figures", title: (s) => named(s) },
    { id: "timeline", title: "Choose the months", unit: "drag, or move the window" },
    { id: "supply", title: "Generation and demand", unit: (s) => (monthsIn(period(s)) <= 3 ? "GWh per day" : "TWh per month") },
    { id: "price", title: "Day-ahead price", unit: "€/MWh" },
    { id: "gap", title: "Imports by price" },
    { id: "wind", title: "Imports by wind and solar" },
    { id: "demand", title: "Imports by demand" },
  ],
  layout: {
    areas: ["legend legend legend", "yearly monthly monthly", "imports exports net",
      "figures figures figures", "timeline timeline timeline", "supply supply price", "gap wind demand"],
    columns: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.6fr)",
    rows: "auto minmax(240px, 1fr) minmax(300px, 1.2fr)",
  },
  note: (s) => (s.show === "analysis" ? "Source: SMARD. Generation minus demand does not add up exactly to the net balance." : "Source: SMARD"),
  draw(state, panels) {
    const tab = state.show === "analysis" ? "analysis" : "overview";
    show(tab);
    sync(state);
    // a panel that was just revealed has no size yet; the kit draws again when it gets one
    const has = (list: string[]) => list.every((id) => panels[id].width > 128 && (AUTO.includes(id) || panels[id].height > 0));
    if (tab === "overview") {
      if (has(OVERVIEW)) drawOverview(state, panels);
    } else if (has(ANALYSIS)) drawAnalysis(state, panels);
  },
});

function drawOverview(state: State, panels: Record<string, PanelBox>) {
  const range = period(state), length = monthsIn(range);
  const isOn = (year: number) => length < ids.length && range[0] <= `${year}-01` && range[1] >= `${year}-12`;
  drawYearly(panels.yearly, years, isOn, ui, chooseYear);
  drawMonthly(panels.monthly, months, range, ui, choose);
  if (!extents.has(length)) extents.set(length, extentsOf(windowPartners(rows, ids, length)));
  drawLists({ imports: panels.imports, exports: panels.exports, net: panels.net },
    partnersOf(within(rows, range)), extents.get(length)!, periodName(range), ui);
}

function drawAnalysis(state: State, panels: Record<string, PanelBox>) {
  const range = period(state);
  drawFigures(panels.figures, figures(days, range));
  drawMonthly(panels.timeline, months, range, ui, choose);
  const steps = course(days, range);
  drawSupply(panels.supply, steps, ui);
  drawPrice(panels.price, steps, ui);
  const tables = TABLES.map(([id, key, heading]) => ({ id, heading, rows: byBand(days, range, key, bandList[key]) }));
  const most = d3.max(tables.flatMap((t) => t.rows), (r) => Math.abs(r.net ?? 0)) || 1;
  for (const t of tables) drawBands(panels[t.id], t.rows, t.heading, most);
}

// The kit has no tabs and no month pickers, so the page adds its own to the header.
const root = document.querySelector<HTMLElement>("main.k-page")!;
const tools = d3.select(root.querySelector<HTMLElement>(".k-tools")!);
const tabs = tools.insert("div", ":first-child").attr("class", "k-options tabs").attr("role", "group").attr("aria-label", "View");
tabs.selectAll("button").data([["overview", "Overview"], ["analysis", "Analysis"]]).join("button")
  .attr("type", "button").attr("data-tab", (d) => d[0]).text((d) => d[1])
  .on("click", (_, d) => ui.set({ show: d[0] === "analysis" ? "analysis" : "" }));

const pickers = tools.insert("div", ":first-child").attr("class", "pickers");
const picker = (name: string) => {
  const label = pickers.append("label").attr("class", "k-control");
  label.append("span").attr("class", "k-name").text(name);
  return label.append("select");
};
const from = picker("From"), to = picker("To");
for (const select of [from, to]) {
  select.selectAll("option").data(ids).join("option").attr("value", (id) => id).text((id) => periodName([id, id]));
  select.on("change", () => choose([from.property("value"), to.property("value")].sort() as Range));
}
const all = tools.insert("button", ":first-child").attr("type", "button").attr("class", "all").text("All years").on("click", () => choose(data));

function sync(state: State) {
  tabs.selectAll<HTMLButtonElement, string[]>("button").attr("aria-pressed", (d) => (d[0] === "analysis") === (state.show === "analysis"));
  const range = period(state);
  from.property("value", range[0]);
  to.property("value", range[1]);
  all.attr("aria-pressed", monthsIn(range) === ids.length);
}

function show(tab: string) {
  root.dataset.tab = tab;
  for (const id of [...OVERVIEW, ...ANALYSIS]) {
    root.querySelector<HTMLElement>(`[data-panel="${id}"]`)!.closest("section")!.hidden = ANALYSIS.includes(id) !== (tab === "analysis");
  }
}
show("overview"); // before the first measurement

// The legend is a key only (docs/encoding/q4.md): hue means direction, so no entry switches off.
for (const button of document.querySelectorAll(".k-legend .k-item")) {
  const key = document.createElement("span");
  key.className = button.className;
  key.append(...button.childNodes);
  button.replaceWith(key);
}
