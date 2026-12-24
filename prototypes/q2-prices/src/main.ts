import { page } from "../../kit/kit";
import { INK } from "../../shared";
import { loadRows } from "./data";
import { analyse, crisisAt, monthKey, sensitivity, shareBelow } from "./model/q2";
import { cursor, dayName, euro, monthName, type At } from "./charts/common";
import { drawPrice } from "./charts/price";
import { FRAMES, drawFrame } from "./charts/frames";
import { drawPanel, type Subject } from "./charts/panel";
import { intoHeadings, type Entry } from "./legends";
import "./q2.css";

const a = analyse(loadRows());
const month = (key: string) => monthName(new Date(`${key}-01T00:00:00Z`));
const calm = `${monthName(new Date(a.before[0].t)).slice(0, 3)}–${monthName(new Date(a.before[a.before.length - 1].t))}`;

const entries: (Entry & { id: string; label: string; color: string; shape: "line" | "dash" })[] = [
  { id: "priceMonth", label: "Monthly average", color: INK.average, shape: "line", weight: "line", panel: "price" },
  { id: "priceHigh", label: "Highest day in month", color: INK.day, shape: "line", weight: "thin", panel: "price" },
  { id: "system", label: "Supply and demand alone (estimate)", color: INK.average, shape: "dash", weight: "thin", panel: "price" },
];

let line = a.start, chosen: string | null = null;
let facts: Parameters<typeof drawPanel>[0];

/** What the breakdown is about: the day or month pointed at, else the chosen month, else the crisis. */
function subject(at: At | null): Subject {
  const day = at?.grain === "day" ? a.rows.find((r) => r.t === at.t) : undefined;
  const key = at ? monthKey(at.t) : chosen;
  const crisis = crisisAt(a, line).main;
  const back = at || chosen ? () => { cur.clear(); if (chosen) ui.select(chosen); } : undefined;
  if (day) {
    const days = a.rows.filter((r) => monthKey(r.t) === monthKey(day.t));
    return { title: dayName(new Date(day.t)), kind: "One day", days: [day], base: days, baseName: `${month(monthKey(day.t))} average`, beta: sensitivity(days), above: null, back };
  }
  if (key || !crisis) {
    const k = key ?? a.months[a.months.length - 1].key;
    const inside = crisis && k >= crisis.first.key && k <= crisis.last.key;
    return { title: month(k), kind: inside ? "A month of the crisis" : "A month outside the crisis", days: a.rows.filter((r) => monthKey(r.t) === k), base: a.before, baseName: calm, beta: a.beta, above: line, back };
  }
  return {
    title: `${month(crisis.first.key)} – ${month(crisis.last.key)}`, kind: "The whole crisis",
    days: crisis.days, base: a.before, baseName: calm, beta: a.beta, above: line, extra: crisis.extra,
  };
}

const cur = cursor((at) => drawPanel(facts, a, subject(at)));

const ui = page({
  title: "The power price crisis",
  controls: [{
    id: "limit", min: 50, max: 450, step: 5, initial: a.start, onPlot: true,
    format: (v) => `${euro(v)} · ${Math.round(shareBelow(a.rows, v) * 100)}% of days below`,
  }],
  legend: entries.map(({ id, label, color, shape }) => ({ id, label, color, shape })),
  panels: [
    { id: "price", title: "Day-ahead price", unit: "€/MWh · drag the line, click a month" },
    { id: "facts" },
    ...FRAMES.map((f) => ({ id: f.id, title: f.title, unit: f.unit })),
  ],
  layout: {
    areas: ["price price price price price price facts", "cover cover plants plants trade trade facts", "cost cost cost value value value facts"],
    columns: "repeat(6, minmax(0, 1fr)) minmax(370px, 2.3fr)",
    rows: "minmax(300px, 1.7fr) minmax(175px, 1fr) minmax(175px, 1fr)",
  },
  selectionLabel: month,
  note: "Source: SMARD. Money figures: daily energy × daily day-ahead price, an estimate, not what consumers paid.",
  draw(state, panels) {
    if (state.selected !== chosen) cur.reset();
    line = state.limit;
    chosen = state.selected;
    facts = panels.facts;
    const crisis = crisisAt(a, line);
    drawPrice(panels.price, a, state, ui, cur, crisis);
    for (const f of FRAMES) drawFrame(panels[f.id], a, f, chosen, crisis.all, ui, cur);
    cur.refresh();
  },
});

intoHeadings(entries);
