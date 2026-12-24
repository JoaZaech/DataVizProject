import * as d3 from "d3";
import { page, type PanelBox, type State } from "../../kit/kit";
import { entry } from "../../shared";
import { drawCompare } from "./charts/compare.ts";
import { drawDetail } from "./charts/detail.ts";
import { drawLists } from "./charts/lists.ts";
import { drawMonthly } from "./charts/monthly.ts";
import { drawYearly } from "./charts/yearly.ts";
import { loadDays, loadRows } from "./data.ts";
import { compare, detail, link, monthsIn, periodName, usualByMonth, within, windowPartners, type Key, type Range } from "./model/analysis.ts";
import { extentsOf, monthly, partnersOf, yearly } from "./model/q4.ts";
import "./style.css"; // after the kit's, so its few overrides win

const rows = loadRows(), days = loadDays();
const years = yearly(rows);
const months = monthly(rows);
const ids = months.map((m) => m.id);
const data: Range = [ids[0], ids[ids.length - 1]];
const latest: Range = [`${years[years.length - 1].year}-01`, data[1]];
const usual = usualByMonth(days);
// how each factor moves with imports: from all loaded days, so it doesn't change with the period
const LINKED: Key[] = ["residual", "demand", "wind", "solar", "nuclear", "coal", "gas", "water", "other", "gap", "priceDE", "priceNb"];
const links = new Map(LINKED.map((k) => [k, link(days, k)]));
const extents = new Map<number, ReturnType<typeof extentsOf>>(); // by window length

/** The one selection both views share: a run of months. */
const period = (s: State): Range => (s.period ? (s.period.split(":") as Range) : latest);
const named = (s: State) => periodName(period(s));
const choose = ([from, to]: Range) => ui.set({ period: `${from}:${to}` });
const chooseYear = (year: number) => choose([`${year}-01`, `${year}-12`]);

const OVERVIEW = ["yearly", "monthly", "imports", "exports", "net"];
const ANALYSIS = ["compare", "detail"];
const AUTO = ["compare"]; // HTML that grows with its content: no height before it is drawn

const ui = page({
  title: "Electricity trade with neighbours",
  unit: (s) => (s.show === "analysis" ? "" : "TWh"), // the analysis names its unit on each group
  legend: [entry("exports"), entry("imports")],
  panels: [
    { id: "yearly", title: "Net balance by year", unit: "TWh per year" },
    { id: "monthly", title: "Net balance by month", unit: "TWh per month · drag to choose months" },
    { id: "imports", title: (s) => `Imports ${named(s)}`, unit: "TWh" },
    { id: "exports", title: (s) => `Exports ${named(s)}`, unit: "TWh" },
    { id: "net", title: (s) => `Net balance ${named(s)}`, unit: "TWh" },
    { id: "compare", title: (s) => `${named(s)} against usual`, unit: "average day · usual: the same months, 2021–2025" },
    { id: "detail", title: (s) => `${named(s)} in detail`, unit: (s) => `${detail(days, period(s), usual).grain} by ${detail(days, period(s), usual).grain.toLowerCase()}` },
  ],
  layout: {
    areas: ["legend legend legend", "yearly monthly monthly", "imports exports net",
      "compare compare detail"],
    columns: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.6fr)",
    rows: "auto minmax(240px, 1fr) minmax(300px, 1.2fr)",
  },
  note: (s) => (s.show === "analysis" ? "Source: SMARD. Moves with imports: day-to-day changes within each month, all days. It shows what goes together, not what causes it. Demand, generation and trade figures do not add up exactly." : "Source: SMARD"),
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
  drawCompare(panels.compare, compare(days, range, usual), links, named(state), monthsIn(range) === ids.length);
  const { grain, steps } = detail(days, range, usual);
  drawDetail(panels.detail, grain, steps, ui);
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
  // the months are chosen on the overview; the analysis only shows them
  const analysis = state.show === "analysis";
  all.property("hidden", analysis);
  pickers.property("hidden", analysis);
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
