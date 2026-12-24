import { page } from "../../kit/kit";
import { INK } from "../../shared";
import { loadRows } from "./data";
import { FACTORS, analyse, type FactorId } from "./model/q2";
import { crosshair } from "./charts/common";
import { drawPrice } from "./charts/price";
import { drawFactors } from "./charts/factors";
import { drawScatter } from "./charts/scatter";
import { intoHeadings, type Entry } from "./legends";
import "./q2.css";

const a = analyse(loadRows());
const cross = crosshair(a.rows[0].t, a.rows[a.rows.length - 1].t);
const label = (id: string | null) => FACTORS.find((f) => f.id === id)!.label;

const entries: (Entry & { id: string; label: string; color: string })[] = [
  { id: "priceMonth", label: "Monthly average", color: INK.average, weight: "line", panel: "price" },
  { id: "priceHigh", label: "Highest day in month", color: INK.day, weight: "thin", panel: "price" },
];

const ui = page({
  title: "Power price and what moves with it",
  legend: entries.map(({ id, label, color }) => ({ id, label, color, shape: "line" })),
  panels: [
    { id: "price", title: "Day-ahead price", unit: "€/MWh" },
    { id: "factors", title: "Correlation with daily price", unit: "r" },
    { id: "scatter", title: (s) => `Daily price against ${label(s.selected).toLowerCase()}`, unit: "€/MWh by GWh/day" },
  ],
  layout: { areas: ["price price", "factors scatter"], columns: "minmax(230px, 280px) minmax(0, 1fr)", rows: "minmax(0, 1fr) minmax(0, 1.15fr)" },
  selected: "residual",
  selectionLabel: label,
  note: "Source: SMARD",
  draw(state, panels) {
    const chosen = state.selected as FactorId;
    cross.hide();
    drawPrice(panels.price, a, state, ui, cross);
    drawFactors(panels.factors, a, chosen, ui);
    drawScatter(panels.scatter, a, chosen, ui);
  },
});

intoHeadings(entries);
