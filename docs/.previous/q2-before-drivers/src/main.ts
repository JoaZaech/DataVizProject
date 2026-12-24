import { page } from "../../kit/kit";
import { INK, VARS } from "../../shared";
import { loadRows } from "./data";
import { analyse } from "./model/q2";
import { crosshair, euroMwh, windowMonths, windowName } from "./charts/common";
import { drawPrice } from "./charts/price";
import { drawGeneration } from "./charts/generation";
import { intoHeadings, type Entry } from "./legends";
import "./q2.css";

const a = analyse(loadRows());
const cross = crosshair(a.rows[0].t, a.rows[a.rows.length - 1].t);
const w = a.windows;

type Item = Entry & { id: string; label: string; color: string; shape?: "line" };
const entries: Item[] = [
  { id: "day", label: "Daily", color: INK.day, shape: "line", weight: "thin", panel: "price", group: "price" },
  { id: "priceMonth", label: "Monthly average", color: INK.average, shape: "line", weight: "line", panel: "price", group: "price" },
  { id: "coal", label: VARS.coal.label, color: VARS.coal.color, panel: "generation", group: "fuel" },
  { id: "gas", label: VARS.gas.label, color: VARS.gas.color, panel: "generation", group: "fuel" },
  { id: "genMonth", label: "Monthly average", color: INK.average, shape: "line", weight: "thin", panel: "generation", group: "grain" },
  ...(w ? [{
    id: "window", label: `${windowMonths(w.then)} average`, color: INK.average, shape: "line" as const, weight: "bar" as const,
    panel: "generation", group: "grain",
    tip: [["Median day price", "Before window"], [euroMwh(a.median), windowName(w.before)]],
  }] : []),
];

const ui = page({
  title: "Power price, coal and gas",
  legend: entries.map(({ id, label, color, shape }) => ({ id, label, color, shape })),
  panels: [
    { id: "price", title: "Day-ahead price", unit: "€/MWh" },
    { id: "generation", title: "Coal and gas generation", unit: "GWh/day" },
  ],
  layout: { areas: ["price", "generation"], columns: "minmax(0, 1fr)", rows: "minmax(0, 1.5fr) minmax(0, 1fr)" },
  note: "Source: SMARD",
  draw(state, panels) {
    cross.hide();
    drawPrice(panels.price, a, state, ui, cross);
    drawGeneration(panels.generation, a, state, ui, cross);
  },
});

intoHeadings(entries, ui.tip);
