import { page } from "../../kit/kit";
import { INK } from "../../shared";
import { loadRows } from "./data";
import { analyse, monthKey } from "./model/q2";
import { crosshair, monthName } from "./charts/common";
import { drawPrice } from "./charts/price";
import { drawDays } from "./charts/detail";
import { intoHeadings, type Entry } from "./legends";
import "./q2.css";

const a = analyse(loadRows());
const first = a.rows[0].t, last = a.rows[a.rows.length - 1].t;
const over = crosshair(first, last), days = crosshair(first, last); // the course, and the two charts of one month
const month = (key: string) => monthName(new Date(`${key}-01T00:00:00Z`));

const entries: (Entry & { id: string; label: string; color: string })[] = [
  { id: "priceMonth", label: "Monthly average", color: INK.average, weight: "line", panel: "price" },
  { id: "priceHigh", label: "Highest day in month", color: INK.day, weight: "thin", panel: "price" },
];

const ui = page({
  title: "Power price and what moves it",
  legend: entries.map(({ id, label, color }) => ({ id, label, color, shape: "line" })),
  panels: [
    { id: "price", title: "Day-ahead price", unit: "€/MWh, click a month" },
    { id: "day", title: (s) => `Day-ahead price, ${month(s.selected!)}`, unit: "€/MWh" },
    { id: "load", title: (s) => `Demand not covered by wind and solar, ${month(s.selected!)}`, unit: "GWh/day" },
  ],
  layout: { areas: ["price", "day", "load"], columns: "minmax(0, 1fr)", rows: "minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr)" },
  selected: a.months[a.months.length - 1].key, // the latest month: the reader finds the others
  selectionLabel: month,
  note: "Source: SMARD",
  draw(state, panels) {
    const chosen = state.selected!;
    over.hide();
    days.hide();
    const inMonth = a.rows.filter((r) => monthKey(r.t) === chosen);
    days.range(inMonth[0].t, inMonth[inMonth.length - 1].t);
    drawPrice(panels.price, a, state, ui, over, chosen);
    drawDays(panels.day, a, chosen, "price", ui, days);
    drawDays(panels.load, a, chosen, "residual", ui, days);
  },
});

intoHeadings(entries);
