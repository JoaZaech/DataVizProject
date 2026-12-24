import * as d3 from "d3";
import { page, type PanelBox, type State } from "../../kit/kit";
import { entry } from "../../shared";
import { drawChange } from "./charts/change.ts";
import { drawCourse } from "./charts/course.ts";
import { drawFlows } from "./charts/flows.ts";
import { drawLists } from "./charts/lists.ts";
import { drawMonthly } from "./charts/monthly.ts";
import { drawYearly } from "./charts/yearly.ts";
import { loadFactors, loadRows } from "./data.ts";
import { extentsOf, listExtents, monthly, partners, partnersOf, yearly } from "./model/q4.ts";
import { byMonth, periodName, shifts, shiftYears, summary, switchPeriod, usualShift, type Range } from "./model/why.ts";
import "./style.css"; // after the kit's, so its few overrides win

const rows = loadRows(), factors = loadFactors();
const years = yearly(rows);
const months = monthly(rows);
const figures = byMonth(rows, factors);
const extents = { year: listExtents(rows), all: extentsOf(partnersOf(rows)) };
const byYear = new Map(years.map((y) => [String(y.year), partners(rows, y.year)]));
byYear.set("all", partnersOf(rows));
const latest = String(years[years.length - 1].year);
const data: Range = [months[0].id, months[months.length - 1].id];
const flipped = switchPeriod(months);
// neighbours keep one place in both flow charts: the biggest trading partner over all years on top
const order = d3.sort(partnersOf(rows), (p) => -(p.imports + p.exports)).map((p) => p.name);

const OVERVIEW = ["yearly", "monthly", "imports", "exports", "net"];
const WHY = ["course", "change", "flows"];
const yearName = (s: State) => (s.selected === "all" ? periodName(data) : s.selected!);

/** The months under "What changed": the reader's own, else the year picked on the overview, else where the balance turned. */
function period(s: State): { selected: Range; compared: Range | null; options: number[]; shift: number | null } {
  const selected: Range = s.period ? (s.period.split(":") as Range)
    : s.selected === "all" ? data
    : s.selected !== latest ? [`${s.selected}-01`, `${s.selected}-12`]
    : flipped;
  const options = shifts(selected, data);
  const shift = options.includes(Number(s.interval)) ? Number(s.interval) : usualShift(options);
  const compared: Range | null = shift === null ? null : [shiftYears(selected[0], shift), shiftYears(selected[1], shift)];
  return { selected, compared, options, shift };
}

const choose = (year: number) => ui.set({ selected: String(year) }); // not ui.select: a second click must not clear it
const chooseMonths = ([from, to]: Range) => ui.set({ period: `${from}:${to}`, interval: "" });

const ui = page({
  title: "Electricity trade with neighbours",
  unit: "TWh",
  legend: [entry("exports"), entry("imports")],
  panels: [
    { id: "yearly", title: "Net balance by year", unit: "TWh per year" },
    { id: "monthly", title: "Net balance by month", unit: "TWh per month" },
    { id: "imports", title: (s) => `Imports ${yearName(s)}`, unit: "TWh" },
    { id: "exports", title: (s) => `Exports ${yearName(s)}`, unit: "TWh" },
    { id: "net", title: (s) => `Net balance ${yearName(s)}`, unit: "TWh" },
    { id: "course", title: "Month by month", unit: "drag to choose months" },
    { id: "change", title: (s) => periodName(period(s).selected) },
    { id: "flows", title: "Flows with neighbours", unit: "TWh" },
  ],
  layout: {
    areas: ["legend legend legend", "yearly monthly monthly", "imports exports net", "course course change", "flows flows flows"],
    columns: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.6fr)",
    rows: "auto minmax(240px, 1fr) minmax(300px, 1.2fr)",
  },
  selected: latest,
  note: "Source: SMARD",
  draw(state, panels) {
    const tab = state.show === "why" ? "why" : "overview";
    show(tab);
    sync(state);
    // a panel that was just revealed has no size yet; the kit draws again when it gets one
    // (the figures table may grow with its content, so it has no height before it is drawn)
    const has = (...ids: string[]) => ids.every((id) => panels[id].width > 128 && (id === "change" || panels[id].height > 0));
    if (tab === "overview") {
      if (!has(...OVERVIEW)) return;
      const isOn = (year: number) => Number(state.selected) === year;
      drawYearly(panels.yearly, years, isOn, ui, choose);
      drawMonthly(panels.monthly, months, isOn, ui, choose);
      drawLists({ imports: panels.imports, exports: panels.exports, net: panels.net },
        byYear.get(state.selected!)!, state.selected === "all" ? extents.all : extents.year, yearName(state), ui);
    } else if (has(...WHY)) drawWhy(state, panels);
  },
});

function drawWhy(state: State, panels: Record<string, PanelBox>) {
  const { selected, compared } = period(state);
  const now = summary(rows, factors, selected);
  const then = compared && summary(rows, factors, compared);
  drawCourse(panels.course, figures, selected, compared, ui, chooseMonths);
  drawChange(panels.change, now, then, [periodName(selected), compared && periodName(compared)]);
  drawFlows(panels.flows, [
    ...(then ? [{ name: periodName(compared!), partners: then.partners, net: then.net }] : []),
    { name: periodName(selected), partners: now.partners, net: now.net },
  ], order, ui);
}

// The kit has no tabs and no month pickers, so the page adds its own to the header.
const root = document.querySelector<HTMLElement>("main.k-page")!;
const tabs = d3.select(root.querySelector<HTMLElement>(".k-tools")!).insert("div", ":first-child").attr("class", "k-options tabs").attr("role", "group").attr("aria-label", "View");
tabs.selectAll("button").data([["overview", "Overview"], ["why", "What changed"]]).join("button")
  .attr("type", "button").attr("data-tab", (d) => d[0]).text((d) => d[1])
  .on("click", (_, d) => ui.set({ show: d[0] === "why" ? "why" : "" }));

const tools = d3.select(root.querySelector<HTMLElement>(".k-tools")!);
const pickers = tools.insert("div", ":first-child").attr("class", "pickers");
const picker = (name: string) => {
  const label = pickers.append("label").attr("class", "k-control");
  label.append("span").attr("class", "k-name").text(name);
  return label.append("select");
};
const from = picker("From"), to = picker("To"), against = picker("Compare with");
for (const select of [from, to]) {
  select.selectAll("option").data(months).join("option").attr("value", (m) => m.id).text((m) => periodName([m.id, m.id]));
  select.on("change", () => chooseMonths([from.property("value"), to.property("value")].sort() as Range));
}
against.on("change", () => ui.set({ interval: against.property("value") }));
const all = tools.insert("button", ".pickers").attr("type", "button").attr("class", "all").text("All years");

function sync(state: State) {
  tabs.selectAll<HTMLButtonElement, string[]>("button").attr("aria-pressed", (d) => (d[0] === "why") === (state.show === "why"));
  const { selected, options, shift } = period(state);
  from.property("value", selected[0]);
  to.property("value", selected[1]);
  against.selectAll("option").data(options.length ? options : [null]).join("option")
    .attr("value", (k) => k ?? "").text((k) => (k === null ? "–" : periodName([shiftYears(selected[0], k), shiftYears(selected[1], k)])));
  against.property("value", shift ?? "").property("disabled", !options.length);
  const whole = state.show === "why" ? selected[0] === data[0] && selected[1] === data[1] : state.selected === "all";
  all.attr("aria-pressed", whole).on("click", () => (state.show === "why" ? chooseMonths(data) : ui.set({ selected: "all" })));
}

function show(tab: string) {
  root.dataset.tab = tab;
  for (const id of [...OVERVIEW, ...WHY]) {
    root.querySelector<HTMLElement>(`[data-panel="${id}"]`)!.closest("section")!.hidden = WHY.includes(id) !== (tab === "why");
  }
  root.querySelector<HTMLElement>(".pickers")?.toggleAttribute("hidden", tab !== "why");
}
show("overview"); // before the first measurement

// The legend is a key only (docs/encoding/q4.md): hue means direction, so no entry switches off.
for (const button of document.querySelectorAll(".k-legend .k-item")) {
  const key = document.createElement("span");
  key.className = button.className;
  key.append(...button.childNodes);
  button.replaceWith(key);
}
