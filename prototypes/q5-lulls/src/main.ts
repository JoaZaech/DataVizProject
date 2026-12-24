// Low wind, low sun: the reader defines a low day, sees what made up the gap, and drills from a month to its days.
import { page, type PanelBox, type State, type Ui } from "../../kit/kit";
import { drawCalendar } from "./charts/calendar";
import { priceColor } from "./charts/common";
import { drawFill } from "./charts/fill";
import { drawLinks } from "./charts/links";
import { drawMonths, type Sort } from "./charts/months";
import { drawCard, drawSupply } from "./charts/supply";
import { loadDays } from "./data";
import { AROUND, LINK_HALF, START, changes, correlations, deviations, gap, histogram, isLow, shareUnder, typical, lowMonths, monthAround, usual, type Day, type Def } from "./model/q5";
import "./q5.css";

const days = loadDays();
const years = [...new Set(days.map((d) => d.year))];
let def: Def = { ...START };
let sort: Sort = "first";
let tab: "gap" | "links" = "gap";
const dev = deviations(days);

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
    { id: "main", title: (s) => (open(s) ? "Daily supply" : ""), unit: (s) => (open(s) || tab === "gap" ? "GWh/day" : "") },
    { id: "side", title: (s) => (open(s) ? "Day" : "Months"), unit: (s) => (open(s) ? "" : s.period) },
    { id: "cal", title: "Calendar" },
  ],
  layout: { areas: ["main side", "cal cal"], columns: "minmax(0, 2.3fr) minmax(0, 1fr)", rows: "minmax(0, 1fr) 190px" },
  note: (s) => (tab === "links" && !open(s) ? `Source: SMARD · all days · daily change against ±${LINK_HALF} days`
    : `Source: SMARD · wind and solar in % of demand · change against non-low days within ${AROUND} days · other: biomass, hydro, nuclear and rest`),
  selectionLabel: () => "← Overview",
  draw(next, panels) {
    state = next;
    tabs.hidden = open(state);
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
    const shown = monthAround(days, state.selected);
    const read = (d: Day) => drawCard(view(panels.side, "card"), d, base[days.indexOf(d)], def);
    drawSupply(view(panels.main, "supply"), shown, def, state.selected, read, ui);
    return;
  }
  if (tab === "links") drawLinks(view(panels.main, "links"), correlations(dev, year ? Number(year) : undefined), years, year, ui);
  else drawFill(view(panels.main, "fill"), [
    { year: "", label: "All years", gap: gap(low, moved) },
    ...years.map((y) => ({ year: String(y), label: String(y), gap: gap(low, moved, y) })),
  ], year, ui);
  drawMonths(view(panels.side, "months"), lowMonths(low).filter((m) => !year || String(m.year) === year), sort, (s) => { sort = s; ui.set({}); }, ui);
}

// ---- two views of the main panel, chosen on its heading; a price scale on the calendar's ----

const heading = document.querySelector('[data-panel="main"]')!.parentElement!.querySelector("h2")!;
const tabs = document.createElement("span");
tabs.className = "tabs";
tabs.innerHTML = `<button type="button" data-tab="gap">Supply change</button><button type="button" data-tab="links">Correlation</button>`;
heading.prepend(tabs);
const mark = () => tabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tab === tab)));
tabs.addEventListener("click", (e) => {
  const next = (e.target as HTMLElement).closest("button")?.dataset.tab as typeof tab | undefined;
  if (next) { tab = next; mark(); ui.set({}); }
});
mark();

const stops = [50, 100, 150, 250, 400];
document.querySelector('[data-panel="cal"]')!.parentElement!.querySelector("h2")!.insertAdjacentHTML("beforeend",
  `<span class="ramp">Price ${stops[0]}<i style="background:linear-gradient(90deg, ${stops.map((v) => `${priceColor(v)} ${(100 * (v - 50)) / 350}%`).join(", ")})"></i>400+ €/MWh</span>`);

// ---- the definition, in the header so it is in view and can be changed in every view ----

function set(next: Partial<Def>) {
  def = { ...def, ...next };
  sync();
  ui.set({});
}

// A typical summer and winter day, marked on the slider's own scale. Labels sit under their mark, pushed apart if they meet.
function seasons({ summer, winter }: { summer: number; winter: number }, max: number) {
  const W = 270, END = 8, HALF = 37; // px: the widget, the slider thumb's inset, half a label
  const marks = [{ name: "summer", v: summer }, { name: "winter", v: winter }]
    .map((m) => ({ ...m, x: END + ((W - 2 * END) * m.v) / max, text: `${m.name} ${Math.round(m.v)} %` }))
    .sort((a, b) => a.x - b.x);
  const [a, b] = marks, push = Math.max(0, 2 * HALF - (b.x - a.x)) / 2;
  const left = Math.max(HALF, a.x - push), at = [left, Math.min(W - HALF, Math.max(left + 2 * HALF, b.x + push))];
  return `<svg class="seasons" width="${W}" height="20" role="img" aria-label="A typical day: ${marks.map((m) => m.text).join(", ")}">${marks
    .map((m, i) => `<line x1="${m.x}" x2="${m.x}" y1="0" y2="6"/><text x="${at[i]}" y="17" text-anchor="middle">${m.text}</text>`).join("")}</svg>`;
}

const tools = document.querySelector<HTMLElement>(".k-tools")!;
const controls = document.createElement("div");
controls.className = "define";
controls.innerHTML = `
  <fieldset class="k-control segments"><legend class="k-name">Low</legend><div class="k-options">
    ${(["both", "wind", "sun"] as const).map((m) => `<label><input type="radio" name="mode" value="${m}"><span>${NAME[m][0].toUpperCase() + NAME[m].slice(1)}</span></label>`).join("")}
  </div></fieldset>
  ${([["wind", "Wind"], ["sun", "Solar"]] as const).map(([key, label]) => {
    const counts = histogram(days, key), tall = Math.max(...counts), year = typical(days, key);
    return `<div class="threshold" data-of="${key}">
      <p class="now"><strong>${label} ≤ <output></output></strong><span class="days"></span></p>
      <svg viewBox="0 0 ${counts.length} 100" preserveAspectRatio="none" aria-hidden="true">${counts.map((n, i) => `<rect x="${i}" width="0.8" y="${100 - (100 * n) / tall}" height="${(100 * n) / tall}"/>`).join("")}</svg>
      <input type="range" name="${key}" min="0" max="${counts.length}" step="1" aria-label="${label} threshold, % of demand">
      ${seasons(year, counts.length)}
    </div>`;
  }).join("")}`;
tools.prepend(controls);
const input = (name: string) => controls.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;

function sync() {
  for (const el of controls.querySelectorAll<HTMLInputElement>('input[name="mode"]')) el.checked = el.value === def.mode;
  for (const key of ["wind", "sun"] as const) {
    const box = controls.querySelector<HTMLElement>(`[data-of="${key}"]`)!;
    box.hidden = def.mode !== "both" && def.mode !== key;
    input(key).value = String(def[key]);
    const under = `${Math.round(shareUnder(days, key, def[key]))} % of days`;
    box.querySelector("output")!.textContent = `${def[key]} %`;
    box.querySelector(".days")!.textContent = under;
    box.querySelectorAll("rect").forEach((bar, i) => bar.classList.toggle("in", i < def[key])); // bar i ends at i + 1 %
    input(key).setAttribute("aria-valuetext", `${def[key]} %, ${under}`);
  }
}
controls.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  set(el.name === "mode" ? { mode: el.value as Def["mode"] } : { [el.name]: Number(el.value) });
});
// the header's Reset brings back the thresholds too (captured, so they are set before the kit redraws)
document.querySelector(".k-reset")!.addEventListener("click", () => { def = { ...START }; sync(); }, true);
sync();
