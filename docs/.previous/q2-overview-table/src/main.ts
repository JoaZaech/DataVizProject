import { page } from "../../kit/kit";
import { INK } from "../../shared";
import { loadRows } from "./data";
import { analyse, monthKey } from "./model/q2";
import { crosshair, monthName } from "./charts/common";
import { drawPrice } from "./charts/price";
import { FRAMES, drawFrame } from "./charts/frames";
import { drawTable, monthsName } from "./charts/table";
import { intoHeadings, type Entry } from "./legends";
import "./q2.css";

const a = analyse(loadRows());
const first = a.rows[0].t, last = a.rows[a.rows.length - 1].t;
const over = crosshair(first, last), parts = crosshair(first, last); // the overview, and the small charts together
const month = (key: string) => monthName(new Date(`${key}-01T00:00:00Z`));

const entries: (Entry & { id: string; label: string; color: string })[] = [
  { id: "priceMonth", label: "Monthly average", color: INK.average, weight: "line", panel: "price" },
  { id: "priceHigh", label: "Highest day in month", color: INK.day, weight: "thin", panel: "price" },
];

const ui = page({
  title: "The power price crisis",
  legend: entries.map(({ id, label, color }) => ({ id, label, color, shape: "line" })),
  panels: [
    { id: "price", title: "Day-ahead price", unit: "€/MWh · click a month to see its days" },
    { id: "facts", title: (s) => (s.selected ? `${month(s.selected)} and other years` : `Before, during, after · ${monthsName(a.compareMonths)}`) },
    ...FRAMES.map((f) => ({ id: f.id, title: f.title, unit: f.unit })),
  ],
  layout: {
    areas: ["price price price facts", "prices residual windsolar demand", "coal gas nuclear exports"],
    columns: "repeat(3, minmax(0, 1fr)) minmax(340px, 1.1fr)",
    rows: "minmax(360px, 1.7fr) minmax(170px, 1fr) minmax(170px, 1fr)",
  },
  selectionLabel: month,
  note: "Source: SMARD",
  draw(state, panels) {
    const chosen = state.selected;
    over.hide();
    parts.hide();
    const days = chosen ? a.rows.filter((r) => monthKey(r.t) === chosen) : a.rows;
    parts.range(days[0].t, days[days.length - 1].t);
    drawPrice(panels.price, a, state, ui, over);
    drawTable(panels.facts, a, chosen);
    for (const f of FRAMES) drawFrame(panels[f.id], a, f, chosen, ui, parts);
  },
});

intoHeadings(entries);
