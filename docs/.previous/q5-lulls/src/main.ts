import { page, type PanelBox, type State } from "../../kit/kit";
import { INK, VARS } from "../../shared";
import { drawDots, type DotSpec } from "./charts/dots";
import { drawEpisodes } from "./charts/episodes";
import { loadRows } from "./data";
import {
  buildDays, dayText, episodes, euroText, highest, lowCut, lowDays, percentText,
  priceDomain, rangeText, supplyDomain, topEpisodes, wholeText, yearAverage, type Day, type Supply,
} from "./model/q5";
import "./q5.css";

const days = buildDays(loadRows());
const cut = lowCut(days);
const low = lowDays(days, cut);
const all = episodes(low);
const rows = topEpisodes(all);
const top = highest(low);

const PRICE = "Day-ahead price";
const conventional = VARS.conventional.label, netImports = VARS.netImports.label;
const definition = `${VARS.windsolar.label} ≤ ${percentText(cut)} % of grid load`;

const tip = (d: Day) => [
  [dayText(d.time), ""],
  [`${PRICE} €/MWh`, wholeText(d.price)],
  [`${conventional} GWh/day`, wholeText(d.conventional)],
  [`${netImports} GWh/day`, wholeText(d.netImports)],
  [`${VARS.windsolar.label} % of grid load`, percentText(d.share)],
];

// ---- linked highlighting: the kept episode stays lit, the pointed day or episode is added to it ----
let pointed: string[] = [];
let kept: ReadonlySet<string> = new Set();
let marking: ((ids: ReadonlySet<string>, apart: ReadonlySet<string>) => void)[] = [];
const light = () => {
  // beside a kept episode, what is pointed at is drawn larger so the two can be told apart
  const same = pointed.length === kept.size && pointed.every((id) => kept.has(id));
  const apart = new Set(kept.size && !same ? pointed : []);
  for (const mark of marking) mark(new Set([...kept, ...pointed]), apart);
};
const point = (ids: string[] | null) => { pointed = ids ?? []; light(); };
const hover = (id: string | null) => point(id === null ? null : [id]);

const supply = (box: PanelBox, key: Supply, name: string, color: string): Omit<DotSpec, "hover"> & { box: PanelBox } => ({
  box, label: `${name} on low days, GWh per day`, axis: "supply", domain: supplyDomain(low), ticks: 8,
  days: low.filter((d) => d[key] !== null), value: (d) => d[key]!, color,
  averages: yearAverage(low, key), averageName: "Year average", averageText: wholeText, tip,
});

const ui = page({
  title: "Low-wind, low-sun days",
  unit: definition, // what makes a day low, in view beside the title
  panels: [
    { id: "price", title: PRICE, unit: "€/MWh" },
    { id: "episodes", title: "Highest-priced episodes per year" },
    { id: "conventional", title: conventional, unit: "GWh/day" },
    { id: "imports", title: netImports, unit: "GWh/day" },
    { id: "together", title: `${conventional} + ${netImports.toLowerCase()}`, unit: "GWh/day" },
  ],
  layout: {
    areas: ["price price price episodes episodes episodes", "conventional conventional imports imports together together"],
    columns: "repeat(6, minmax(0, 1fr))",
    rows: "minmax(0, 1.2fr) minmax(0, 1fr)",
  },
  note: "Source: SMARD",
  selectionLabel: (id) => { const e = all.find((o) => o.id === id); return e ? rangeText(e.first, e.last) : id; },
  draw(state: State, panels) {
    pointed = [];
    kept = new Set(all.find((e) => e.id === state.selected)?.ids);
    const price: DotSpec = {
      label: `${PRICE} on low days, euros per megawatt-hour`, axis: "price", domain: priceDomain(low),
      days: low, value: (d) => d.price, color: INK.day,
      averages: yearAverage(low, "price"), averageName: "Year average", averageText: euroText,
      top: top && { day: top, lines: [euroText(top.price), dayText(top.time)] }, tip, hover,
    };
    marking = [
      drawDots(panels.price, price, ui),
      ...[
        supply(panels.conventional, "conventional", conventional, VARS.conventional.color),
        supply(panels.imports, "netImports", netImports, VARS.netImports.color),
        supply(panels.together, "together", `${conventional} + ${netImports.toLowerCase()}`, INK.day),
      ].map(({ box, ...spec }) => drawDots(box, { ...spec, hover }, ui)),
      drawEpisodes(panels.episodes, rows, state.selected, ui, point),
    ];
    light();
  },
});

