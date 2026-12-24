import * as d3 from "d3";
import { page, type PanelBox, type State } from "../../kit/kit";
import { entry, INK } from "../../shared";
import { drawCourse } from "./charts/course.ts";
import { drawLists } from "./charts/lists.ts";
import { drawMade } from "./charts/made.ts";
import { drawMonthly } from "./charts/monthly.ts";
import { drawPairs } from "./charts/pairs.ts";
import { drawYearly } from "./charts/yearly.ts";
import { SOURCE, whole } from "./charts/sources.ts";
import { loadDays, loadRows } from "./data.ts";
import { change, detail, made, monthsIn, monthsName, periodName, SUPPLY, within, windowPartners, type Range } from "./model/analysis.ts";
import { extentsOf, monthly, partnersOf, yearly } from "./model/q4.ts";
import "./style.css"; // after the kit's, so its few overrides win

const rows = loadRows(), days = loadDays();
const years = yearly(rows);
const months = monthly(rows);
const ids = months.map((m) => m.id);
const data: Range = [ids[0], ids[ids.length - 1]];
const latest: Range = [`${years[years.length - 1].year}-01`, data[1]];
const extents = new Map<number, ReturnType<typeof extentsOf>>(); // by window length

/** The one selection both views share: a run of months. */
const period = (s: State): Range => (s.period ? (s.period.split(":") as Range) : latest);
const named = (s: State) => periodName(period(s));
const choose = ([from, to]: Range) => ui.set({ period: `${from}:${to}` });
const chooseYear = (year: number) => choose([`${year}-01`, `${year}-12`]);

const OVERVIEW = ["yearly", "monthly", "imports", "exports", "net"];
const ANALYSIS = ["course", "balance", "sources", "price"];

/** The chosen months that imported (or all of them), beside the same months of the export years. */
function compared(s: State) {
  const range = period(s), c = change(days, range);
  const name = c.months.length === monthsIn(range) ? periodName(range) : monthsName(c.months);
  return { ...c, names: ["2021–22", name] as [string, string] };
}
const more = (v: number) => (Math.round(v) === 0 ? "as much" : `${whole(Math.abs(v))} ${v > 0 ? "more" : "less"}`);

function balanceTitle(s: State) {
  const { now, before } = compared(s);
  return `Germany used ${more(now.demand - before.demand)}, and made ${more(made(now) - made(before))}`;
}

/** The two sources that moved furthest the same way as the total. */
function sourcesTitle(s: State) {
  const { now, before } = compared(s);
  const total = made(now) - made(before);
  const top = SUPPLY.map((k) => ({ k, by: now[k] - before[k] })).filter((d) => Math.sign(d.by) === Math.sign(total))
    .sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  const names = top.filter((d, i) => i < 2 && Math.abs(d.by) >= Math.abs(top[0].by) / 4).map((d) => SOURCE[d.k].name.toLowerCase());
  return `What it made ${total < 0 ? "less" : "more"} of: mostly ${names.join(" and ")}`;
}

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
    { id: "course", title: (s) => `How it happened: ${named(s)}`, unit: (s) => {
      const grain = detail(days, period(s)).grain.toLowerCase();
      return `${grain} by ${grain}${compared(s).importing ? " · the months with imports (orange below) are compared underneath" : ""}`;
    } },
    { id: "balance", title: balanceTitle, unit: "GWh a day" },
    { id: "sources", title: sourcesTitle, unit: "GWh a day" },
    { id: "price", title: "Price of power", unit: "€ per MWh" },
  ],
  layout: {
    areas: ["legend legend legend", "yearly monthly monthly", "imports exports net",
      "course course course", "balance sources price"],
    columns: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.6fr)",
    rows: "auto minmax(240px, 1fr) minmax(300px, 1.2fr)",
  },
  note: (s) => (s.show === "analysis" ? "Source: SMARD. Average day. Compared: the chosen months in which Germany imported (all of them if none did), with the same months of 2021–22, so summer is not set against winter. Made minus used is not exactly what was traded: SMARD’s figures do not add up. Water + biomass includes pumped storage and other renewables." : "Source: SMARD"),
  draw(state, panels) {
    const tab = state.show === "analysis" ? "analysis" : "overview";
    show(tab);
    sync(state);
    // a panel that was just revealed has no size yet; the kit draws again when it gets one
    const has = (list: string[]) => list.every((id) => panels[id].width > 128 && panels[id].height > 0);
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
  const { grain, steps } = detail(days, period(state));
  drawCourse(panels.course, grain, steps, ui);
  const c = compared(state), [before, now] = c.names;
  const rows = [[`Same months, ${before}`, c.before], [now, c.now]] as const;
  drawPairs(panels.balance, "Electricity used and made in Germany, before and now, GWh a day", rows.map(([name, v]) => ({
    name,
    note: v.net === null ? "" : `${v.net < 0 ? "Bought" : "Sold"} ${whole(Math.abs(v.net))} a day ${v.net < 0 ? "from" : "to"} neighbours`,
    bars: [{ label: "Used", value: v.demand, color: INK.average }, { label: "Made", value: made(v), color: INK.other }],
  })), whole);
  drawMade(panels.sources, c, c.names, ui);
  drawPairs(panels.price, "Day-ahead price, Germany and neighbours, euros per MWh", rows.map(([name, v]) => {
    const gap = Math.round(v.priceDE ?? 0) - Math.round(v.priceNb ?? 0);
    return {
      name,
      note: gap === 0 ? "Same price as next door" : `Germany €${Math.abs(gap)} ${gap > 0 ? "dearer" : "cheaper"} than next door`,
      bars: [{ label: "Germany", value: v.priceDE ?? 0, color: INK.average }, { label: "Neighbours", value: v.priceNb ?? 0, color: INK.context }],
    };
  }), (v) => `€${whole(v)}`);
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
