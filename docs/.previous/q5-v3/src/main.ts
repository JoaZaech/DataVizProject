// Low wind, low sun: the reader defines a low day, sees what made up the gap, and drills from a spell to its days.
import { page, type PanelBox, type State, type Ui } from "../../kit/kit";
import { drawCalendar } from "./charts/calendar";
import { drawFill } from "./charts/fill";
import { drawMap } from "./charts/map";
import { drawSpells, type Sort } from "./charts/spells";
import { drawCard, drawSupply } from "./charts/supply";
import { loadDays } from "./data";
import {
  START, changes, gap, isLow, rangeText, dayText, spells, usual, windowAround,
  type Day, type Def,
} from "./model/q5";
import "./q5.css";

const days = loadDays();
const years = [...new Set(days.map((d) => d.year))];
let def: Def = { ...START };
let sort: Sort = "peak";

// the comparison is worked out once per definition, not on every redraw
let cached = "", base = usual(days, def), moved = changes(days, def, base);
function compared() {
  const key = JSON.stringify(def);
  if (key !== cached) { cached = key; base = usual(days, def); moved = changes(days, def, base); }
  return { base, moved };
}

const NAME = { both: "Both", wind: "Wind", sun: "Solar" };
const count = () => days.filter((d) => isLow(d, def)).length;
const open = (s: State) => s.selected !== null;

let state: State;
const ui: Ui = page({
  title: "Low-wind, low-sun days",
  unit: () => `${count()} of ${days.length.toLocaleString("en")} days`,
  panels: [
    { id: "main", title: (s) => (open(s) ? "What supplied these days" : "Which days count as low"), unit: (s) => (open(s) ? "GWh/day" : "drag the lines") },
    { id: "fill", title: "What made up the gap", unit: "GWh a day, low days vs. usual" },
    { id: "side", title: (s) => (open(s) ? "This day" : "Spells of low days"), unit: (s) => (open(s) ? "" : s.period) },
    { id: "cal", title: "When they happened", unit: "low days dark" },
  ],
  layout: {
    areas: ["main fill side", "cal cal cal"],
    columns: "minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 0.75fr)",
    rows: "minmax(0, 1fr) 190px",
  },
  note: "Source: SMARD",
  selectionLabel: (id) => `← Overview (${dayText(days.find((d) => d.id === id)!.time)})`,
  draw(next, panels) {
    state = next;
    document.querySelector(".k-page")!.classList.toggle("drill", open(state));
    // the class just changed the grid, so the boxes are measured again
    for (const p of Object.values(panels)) Object.assign(p, { width: p.el.clientWidth, height: p.el.clientHeight });
    draw(panels);
    if (JSON.stringify(def) !== JSON.stringify(START)) document.querySelector(".k-reset")!.classList.remove("off");
  },
});

/** The charts of a view are kept between redraws; switching view empties the panel first. */
function view(box: PanelBox, name: string) {
  if (box.el.dataset.view !== name) { box.el.replaceChildren(); box.el.dataset.view = name; }
  return box;
}

function draw(panels: Record<string, PanelBox>) {
  const { base, moved } = compared();
  const low = days.filter((d) => isLow(d, def));
  const year = state.period;
  drawCalendar(panels.cal, days, def, year, state.selected, ui);

  if (state.selected !== null) {
    const shown = windowAround(days, state.selected, def);
    const read = (d: Day) => drawCard(view(panels.side, "card"), d, base[days.indexOf(d)], def);
    drawSupply(view(panels.main, "supply"), shown, def, state.selected, read, ui);
    const range = shown.filter((d) => isLow(d, def));
    panels.main.el.setAttribute("aria-description", range.length ? `Low days ${rangeText(range[0].time, range.at(-1)!.time)}` : "No low days here");
    return;
  }
  drawMap(view(panels.main, "map"), days, def, year, set, ui);
  drawFill(view(panels.fill, "fill"), [
    { year: "", label: "All years", gap: gap(low, moved) },
    ...years.map((y) => ({ year: String(y), label: String(y), gap: gap(low, moved, y) })),
  ], year, ui);
  drawSpells(view(panels.side, "spells"), spells(low).filter((s) => !year || String(s.year) === year), sort, (s) => { sort = s; ui.set({}); }, ui);
}

// ---- the definition, in the header so it is in view and can be changed in every view ----

function set(next: Partial<Def>) {
  def = { ...def, ...next };
  sync();
  ui.set({});
}

const tools = document.querySelector<HTMLElement>(".k-tools")!;
const controls = document.createElement("div");
controls.className = "define";
controls.innerHTML = `
  <fieldset class="k-control segments"><legend class="k-name">Low</legend><div class="k-options">
    ${(["both", "wind", "sun"] as const).map((m) => `<label><input type="radio" name="mode" value="${m}"><span>${NAME[m][0].toUpperCase() + NAME[m].slice(1)}</span></label>`).join("")}
  </div></fieldset>
  ${([["wind", "Wind", 50], ["sun", "Solar", 25]] as const).map(([key, label, max]) => `<label class="k-control" data-of="${key}">
    <span class="k-name">${label} ≤</span><input type="range" name="${key}" min="1" max="${max}" step="1"><output class="k-value"></output></label>`).join("")}`;
tools.prepend(controls);
const input = (name: string) => controls.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;

function sync() {
  for (const el of controls.querySelectorAll<HTMLInputElement>('input[name="mode"]')) el.checked = el.value === def.mode;
  for (const key of ["wind", "sun"] as const) {
    const box = controls.querySelector<HTMLElement>(`[data-of="${key}"]`)!;
    box.hidden = def.mode !== "both" && def.mode !== key;
    input(key).value = String(def[key]);
    box.querySelector("output")!.textContent = `${def[key]} %`;
  }
}
controls.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  set(el.name === "mode" ? { mode: el.value as Def["mode"] } : { [el.name]: Number(el.value) });
});
// the header's Reset brings back the thresholds too (captured, so they are set before the kit redraws)
document.querySelector(".k-reset")!.addEventListener("click", () => { def = { ...START }; sync(); }, true);
sync();
