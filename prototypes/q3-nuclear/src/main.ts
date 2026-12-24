import { page } from "../../kit/kit";
import { loadRows } from "./data.ts";
import { STACK, WINDOWS, buckets, buildDays, changes, countryRows, label, sourceRows, type Interval, type SeriesId } from "./model/q3.ts";
import { drawSupply } from "./charts/supply.ts";
import { drawList } from "./charts/list.ts";
import { drawCompare } from "./charts/compare.ts";
import { colour } from "./charts/format.ts";
import "./q3.css";

const days = buildDays(loadRows());
const change = changes(days);
const sources = sourceRows(change).map((r) => ({ ...change[r.id], part: r.part }));
const countries = countryRows(change).map((id) => ({ ...change[id], part: false }));

const ui = page({
  title: "Supply before and after the nuclear exit",
  unit: "GWh/day, mean per day",
  controls: [{ id: "interval", initial: "week", options: [{ value: "month", label: "Month" }, { value: "week", label: "Week" }, { value: "day", label: "Day" }] }],
  legend: [...STACK].reverse().map((id) => ({ id, label: label(id), color: colour(id) })),
  selected: "netImports",
  selectionLabel: (id) => label(id as SeriesId),
  panels: [
    { id: "supply", title: "Supply over time" },
    { id: "change", title: "What changed, by source" },
    { id: "compare", title: (s) => `${label(s.selected as SeriesId)}: before and after` },
    { id: "countries", title: "Net imports, by country" },
  ],
  layout: {
    areas: ["supply supply", "change compare", "change countries"],
    columns: "minmax(0, 1fr) minmax(0, 1fr)",
    rows: "minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1fr)",
  },
  note: "Source: SMARD",
  draw(state, panels) {
    const years = WINDOWS.map((w) => buckets(days, w, state.interval as Interval));
    drawSupply(panels.supply, years, state, ui);
    drawList(panels.change, sources, "Sources", state, ui);
    drawCompare(panels.compare, state.selected as SeriesId, years, ui);
    drawList(panels.countries, countries, "Net imports by country", state, ui);
  },
});
