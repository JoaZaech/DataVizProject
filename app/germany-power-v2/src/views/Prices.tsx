// The power price crisis: the monthly price with a line the reader drags, five small charts of the system, and a
// breakdown of whatever date is pointed at. One date is shared by all charts (pointer, wheel, arrow keys).
import * as d3 from "d3";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Clip, Fill, Limit, Svg, TimeAxis, YAxis, linear, textWidth, type Domain, type Size } from "../components/chart";
import { Legend, PageBar } from "../components/controls";
import { Grid } from "../components/Grid";
import { INK, VARS } from "../colors";
import { COUNTRIES, breakdown, crisisAt, daysIn, means, monthKey, sensitivity, shareBelow, type Analysis, type Field, type Row, type Step } from "../metrics/q2";
import { Linked } from "../pins";
import type { Window } from "../metrics/period";
import { setParams, toggled, useSelection } from "../selection";

const LEFT = 46, RIGHT = 14;
const whole = d3.format(",.0f");
const amount = (v: number) => (Number.isNaN(v) ? "–" : Math.round(v) < 0 ? `−${whole(-v)}` : whole(Math.abs(v)));
const signed = (v: number) => (Math.round(v) > 0 ? `+${whole(v)}` : amount(v));
export const euro = (v: number) => (Math.round(v) < 0 ? `−€${whole(-v)}` : `€${whole(Math.abs(v))}`);
const dayName = d3.utcFormat("%-d %b %Y");
export const monthName = d3.utcFormat("%b %Y");
const month = (key: string) => monthName(new Date(`${key}-01T00:00:00Z`));
const january = (d: Date) => (d.getUTCMonth() === 0 ? String(d.getUTCFullYear()) : "");

/** A linked stretch as a time axis shows it: at least a quarter, so a line has points to join. */
const widened = ([a, b]: Window): Window => {
  const pad = Math.max(0, 92 * 864e5 - (b - a)) / 2;
  return [a - pad, b + pad - 1]; // short of the next period, so its label is not drawn half off the plot
};
const shortMonth = d3.utcFormat("%b %y");

type Grain = "month" | "day";
export interface At { t: number; grain: Grain }
/** The date a grain stands for: the day itself, or the middle of its month, where monthly points sit. */
function snap(t: number, grain: Grain) {
  if (grain === "day") return Math.round(t / 864e5) * 864e5;
  const start = d3.utcMonth.floor(new Date(t));
  return (start.getTime() + d3.utcMonth.offset(start, 1).getTime()) / 2;
}
/** The pointed date as a chart of this grain shows it: a month says nothing about single days. */
const shownAt = (at: At | null, grain: Grain, [first, last]: Domain) => {
  const t = at && (grain === "month" ? snap(at.t, "month") : at.grain === "day" ? at.t : null);
  return t === null || t < first || t > last ? null : t;
};

/** The surface over a plot: pointer, click, wheel and arrows move the shared date. */
function Cursor({ plot: [left, top, right, bottom], x, grain, span, at, move, pick }: {
  plot: [number, number, number, number]; x: (px: number) => number; grain: Grain; span: Domain; at: At | null;
  move: (at: At | null) => void; pick?: (t: number) => void;
}) {
  const ref = useRef<SVGRectElement>(null);
  const [first, last] = span;
  const go = (t: number) => { const next = Math.max(first, Math.min(last, snap(t, grain))); move({ t: next, grain }); return next; };
  const under = (e: { clientX: number }) => go(x(e.clientX - ref.current!.ownerSVGElement!.getBoundingClientRect().left));
  const step = (n: number) => {
    const from = at && at.grain === grain ? at.t : last;
    go(grain === "day" ? from + n * 864e5 : d3.utcMonth.offset(new Date(from), n).getTime());
  };
  const wheel = useRef<(e: WheelEvent) => void>(() => {});
  const turned = useRef(0);
  wheel.current = (e) => {
    e.preventDefault(); // over a chart the wheel moves through time
    turned.current += e.deltaY + e.deltaX;
    if (Math.abs(turned.current) >= 24) { step(Math.sign(turned.current)); turned.current = 0; }
  };
  useEffect(() => {
    const el = ref.current!, f = (e: WheelEvent) => wheel.current(e);
    el.addEventListener("wheel", f, { passive: false });
    return () => el.removeEventListener("wheel", f);
  }, []);
  return (
    <rect ref={ref} className={`hit ${pick ? "pointer" : ""}`} x={left} y={top} width={Math.max(0, right - left)} height={Math.max(0, bottom - top)}
      tabIndex={0} role="slider" aria-label="Date" aria-valuemin={first} aria-valuemax={last} aria-valuenow={at?.t ?? last}
      aria-valuetext={at ? (grain === "day" ? dayName : monthName)(new Date(at.t)) : ""}
      onPointerMove={under} onPointerDown={under} onClick={(e) => pick?.(under(e))}
      onKeyDown={(e) => {
        const n = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key];
        if (e.key === "Escape") return move(null);
        if (e.key === "Enter" && at) return pick?.(at.t);
        if (n) { e.preventDefault(); step(n); }
      }} />
  );
}

const Cross = ({ x, top, bottom, dots }: { x: number; top: number; bottom: number; dots: { y: number; color: string }[] }) => (
  <g pointerEvents="none">
    <line x1={x} x2={x} y1={top} y2={bottom} stroke="var(--muted-foreground)" />
    {dots.map((d, i) => <circle key={i} r={3.5} cx={x} cy={d.y} fill="var(--card)" stroke={d.color} strokeWidth={2} />)}
  </g>
);

type Crisis = ReturnType<typeof crisisAt>;

function Price({ width, height, a, line, crisis, chosen, off, year, window, at, move, choose }: Size & {
  window: Window | null; a: Analysis; line: number; crisis: Crisis; chosen: string | null; off: string[]; year: number | null; at: At | null; move: (at: At | null) => void; choose: (key: string) => void;
}) {
  const left = LEFT, right = width - RIGHT, top = 34, bottom = height - 22;
  const shown = { month: !off.includes("priceMonth"), high: !off.includes("priceHigh"), system: !off.includes("system") };
  const system = useMemo(() => a.months.map((m) => {
    const b = breakdown(daysIn(a.rows, { first: m, last: m }), a.before, a.beta);
    return b.to - b.steps[3].euro; // without what these three don't explain
  }), [a]);
  const domain: Domain = window ? widened(window) : [a.rows[0].t, a.rows[a.rows.length - 1].t];
  const inside = a.months.filter((m) => m.t >= domain[0] && m.t <= domain[1]);
  const span: Domain = [inside[0].t, inside[inside.length - 1].t];
  const values = inside.flatMap((m) => [...(shown.month ? [m.price] : []), ...(shown.high ? [m.high.value] : [])]);
  const y = linear(d3.extent([0, line, ...values]) as Domain, [bottom, top], 6);
  const x = d3.scaleLinear(domain, [left, right]);
  const c = crisis.main;
  const from = (s: { first: { t: number; end: number } }) => x(s.first.t - (s.first.end - s.first.t));
  const title = c ? `Crisis ${monthName(new Date(c.first.t))} – ${monthName(new Date(c.last.t))}` : "No month averaged above the line";
  const rest = c ? `${c.months} months · average ${euro(c.price)}/MWh · ${amount(c.above)} days above the line` : "";
  const titleWidth = textWidth(title, 13, 600) + (rest ? 10 + textWidth(rest) : 0);
  const path = (value: (i: number) => number) => d3.line<number>().x((i) => x(a.months[i].t)).y((i) => y(value(i)))(d3.range(a.months.length)) ?? "";
  const picked = a.months.find((m) => m.key === chosen);
  const t = shownAt(at, "month", span);
  const i = t === null ? -1 : a.months.findIndex((m) => m.key === monthKey(t));
  return (
    <Svg width={width} height={height} label="Day-ahead price per month in €/MWh, with a movable line and the stretches above it">
      {year && !window && <rect fill={INK.area} x={x(Date.UTC(year, 0, 1))} width={x(Date.UTC(year + 1, 0, 1)) - x(Date.UTC(year, 0, 1))} y={top} height={bottom - top} />}
      <YAxis scale={y} cross={[left, right]} ticks={6} zero />
      <TimeAxis domain={domain} range={[left, right]} cross={[top, bottom]} ticks={window ? 6 : 20} format={window ? shortMonth : january} />
      <g className="stretches">
        <Clip x0={left} x1={right} y0={top - 10} y1={bottom}>
        {crisis.all.map((s) => (
          <path key={s.first.key} d={`M${from(s)},${bottom}V${top - 8}H${x(s.last.end)}V${bottom}`} fill="none" stroke="var(--strong)"
            strokeWidth={s.first.key === c?.first.key ? 1.5 : 0.75} />
        ))}
        </Clip>
        <text y={top - 16} x={Math.max(left, Math.min(c ? from(c) : left, right - titleWidth))} style={{ fill: "var(--head)" }}>
          <tspan fontWeight={600}>{title}</tspan><tspan dx={10}>{rest}</tspan>
        </text>
      </g>
      <Clip x0={left} x1={right} y0={top - 4} y1={bottom}>
        {shown.high && <path fill="none" stroke={INK.day} strokeWidth={1.25} strokeLinejoin="round" d={path((k) => a.months[k].high.value)} />}
        {shown.system && <path fill="none" stroke={INK.average} strokeWidth={1.5} strokeDasharray="2 3" d={path((k) => system[k])} />}
        {shown.month && <path fill="none" stroke={INK.average} strokeWidth={2.5} strokeLinejoin="round" d={path((k) => a.months[k].price)} />}
      </Clip>
      {picked && picked.t >= domain[0] && picked.t <= domain[1] && <circle r={5} cx={x(picked.t)} cy={y(picked.price)} fill={INK.average} stroke="var(--card)" strokeWidth={1.5} />}
      {t !== null && <Cross x={x(t)} top={top} bottom={bottom} dots={[
        ...(shown.high ? [{ y: y(a.months[i].high.value), color: INK.day }] : []),
        ...(shown.system ? [{ y: y(system[i]), color: INK.average }] : []),
        ...(shown.month ? [{ y: y(a.months[i].price), color: INK.average }] : []),
      ]} />}
      <Cursor plot={[left, top, right, bottom]} x={x.invert} grain="month" span={span} at={at} move={move} pick={(v) => choose(monthKey(v))} />
      <Limit scale={y} value={line} min={50} max={450} step={5} x0={left} x1={right}
        format={(v) => `${euro(v)} · ${Math.round(shareBelow(a.rows, v) * 100)}% of days below`}
        onChange={(v) => setParams({ line: v === a.start ? null : v })} />
    </Svg>
  );
}

interface FrameSpec { id: string; title: string; unit: string; series: { field: Field; name: string; color: string }[] }
const imports = { color: VARS.imports.color }, exports_ = { color: VARS.exports.color };
const FRAMES: FrameSpec[] = [
  { id: "cover", title: "Demand, wind + solar", unit: "GWh/day", series: [
    { field: "demand", name: "Demand", color: INK.average }, { field: "windsolar", name: VARS.windsolar.label, color: VARS.windsolar.color }] },
  { id: "plants", title: "Power plants", unit: "GWh/day", series: [
    { field: "coal", name: VARS.coal.label, color: VARS.coal.color }, { field: "gas", name: VARS.gas.label, color: VARS.gas.color },
    { field: "nuclear", name: VARS.nuclear.label, color: VARS.nuclear.color }] },
  { id: "trade", title: "Imports and exports", unit: "GWh/day", series: [
    { field: "imports", name: "Imports", ...imports }, { field: "exports", name: "Exports", ...exports_ }] },
  { id: "cost", title: "What the demand cost", unit: "€M/day", series: [{ field: "demandValue", name: "Demand × price", color: INK.average }] },
  { id: "value", title: "Imports cost, exports earned", unit: "€M/day", series: [
    { field: "importValue", name: "Imports", ...imports }, { field: "exportValue", name: "Exports", ...exports_ }] },
];
const dayOfMonth = d3.utcFormat("%-d");

function Frame({ width, height, a, frame, chosen, crisis, window, at, move, choose }: Size & {
  window: Window | null; a: Analysis; frame: FrameSpec; chosen: string | null; crisis: Crisis; at: At | null; move: (at: At | null) => void; choose: (key: string) => void;
}) {
  const left = LEFT, right = width - RIGHT + 8, top = 20, bottom = height - 20;
  const stretch = !chosen && window ? widened(window) : null;
  const points: Row[] = chosen ? a.rows.filter((r) => monthKey(r.t) === chosen) : stretch ? a.months.filter((m) => m.t >= stretch[0] && m.t <= stretch[1]) : a.months;
  const values = points.flatMap((p) => frame.series.map((s) => p[s.field])).filter(Number.isFinite);
  const y = linear(d3.extent([0, ...values]) as Domain, [bottom, top], 4);
  const domain: Domain = chosen ? [points[0].t, points[points.length - 1].t] : stretch ?? [a.rows[0].t, a.rows[a.rows.length - 1].t];
  const range: Domain = chosen ? [left + 6, right - 6] : [left, right];
  const x = d3.scaleLinear(domain, range);
  const grain: Grain = chosen ? "day" : "month";
  const span: Domain = [points[0].t, points[points.length - 1].t];
  const t = shownAt(at, grain, span);
  const p = t === null ? undefined : points.find((q) => q.t === t);
  return (
    <Svg width={width} height={height} label={`${frame.title} ${chosen ? "per day" : "per month"}`}>
      <YAxis scale={y} cross={[left, right]} ticks={4} zero />
      <TimeAxis domain={domain} range={range} cross={[top, bottom]} ticks={chosen ? 8 : stretch ? 4 : 6} format={chosen ? (d) => dayOfMonth(d) : stretch ? shortMonth : january} />
      {!chosen && crisis.all.flatMap((s) => [s.first.t - (s.first.end - s.first.t), s.last.end]).filter((v) => v >= domain[0] && v <= domain[1]).map((v) => (
        <line key={v} x1={x(v)} x2={x(v)} y1={top} y2={bottom} stroke="var(--line)" />
      ))}
      <Clip x0={left} x1={right} y0={top - 4} y1={bottom + 1}>
        {frame.series.map((s) => (
          <path key={s.field} fill="none" stroke={s.color} strokeWidth={1.75} strokeLinejoin="round"
            d={d3.line<Row>().defined((d) => Number.isFinite(d[s.field])).x((d) => x(d.t)).y((d) => y(d[s.field]))(points) ?? ""} />
        ))}
      </Clip>
      {/* the key names the series in their colours and carries their values at the date pointed at */}
      <text x={0} y={12}>
        {frame.series.map((s, i) => <tspan key={s.field} dx={i ? 10 : 0} fill={s.color} style={{ fill: s.color }} fontWeight={600}>{p ? `${s.name} ${amount(p[s.field])}` : s.name}</tspan>)}
      </text>
      {p && <text x={right} y={12} textAnchor="end" style={{ fill: "var(--muted-foreground)" }}>{(chosen ? dayName : monthName)(new Date(p.t))}</text>}
      {t !== null && p && <Cross x={x(t)} top={top} bottom={bottom} dots={frame.series.filter((s) => Number.isFinite(p[s.field])).map((s) => ({ y: y(p[s.field]), color: s.color }))} />}
      <Cursor plot={[left, top, right, bottom]} x={x.invert} grain={grain} span={span} at={at} move={move} pick={chosen ? undefined : (v) => choose(monthKey(v))} />
    </Svg>
  );
}

interface Subject {
  title: string; kind: string; days: Row[]; base: Row[]; baseName: string; beta: number;
  above: number | null; extra?: number; back?: () => void;
}
const NAMES: Record<Step["key"], (d: number) => string> = {
  demand: (d) => `Demand ${d < 0 ? "lower" : "higher"}`,
  windsolar: (d) => `${d < 0 ? "Less" : "More"} wind + solar`,
  nuclear: (d) => `${d < 0 ? "Less" : "More"} nuclear`,
  rest: () => "Not explained by these",
};

/** The price of the subject, what moved it against a base, what it cost and where the imports came from. */
function Breakdown({ width, s }: { width: number; s: Subject }) {
  const now = means(s.days), was = means(s.base), b = breakdown(s.days, s.base, s.beta);
  let level = b.from;
  const rows = [
    { name: s.baseName, calc: "", from: 0, to: b.from, value: amount(b.from), total: true },
    ...b.steps.map((step) => {
      const from = level;
      level += step.euro;
      return {
        name: NAMES[step.key](step.gwh ?? 0), from, to: level, value: signed(step.euro), total: false,
        calc: step.gwh === null ? (s.kind === "One day" ? "" : "fuel, CO₂") : `${signed(step.gwh)} GWh/day × €${b.beta.toFixed(2)}`,
      };
    }),
    { name: s.title, calc: "", from: 0, to: b.to, value: amount(b.to), total: true },
  ];
  const ROW = 32;
  const x = d3.scaleLinear(d3.extent(rows.flatMap((r) => [r.from, r.to, 0])) as Domain, [4, width - 46]);
  const lines: string[][] = [
    ["", s.kind === "One day" ? "This day" : s.extra === undefined ? s.title : "Crisis", s.kind === "One day" ? "Month avg." : s.baseName],
    ["Demand cost, €M/day", amount(now.demandValue), amount(was.demandValue)],
    ["Imports, GWh/day", amount(now.imports), amount(was.imports)],
    ["Imports cost, €M/day", amount(now.importValue), amount(was.importValue)],
    ["Exports, GWh/day", amount(now.exports), amount(was.exports)],
    ["Exports earned, €M/day", amount(now.exportValue), amount(was.exportValue)],
    ["Neighbours’ price, €/MWh", amount(now.neighbours), amount(was.neighbours)],
    ...(s.days.length > 1 ? [["Price rise per extra GWh, €", sensitivity(s.days).toFixed(2), sensitivity(s.base).toFixed(2)]] : []),
    ...(s.above === null ? [] : [["Days above the line", `${s.days.filter((d) => d.price > s.above!).length} of ${s.days.length}`, `${s.base.filter((d) => d.price > s.above!).length} of ${s.base.length}`]]),
  ];
  const top = d3.sort(COUNTRIES.map((c) => ({ c, v: now[c] })), (d) => -d.v).slice(0, 3);
  return (
    <div className="breakdown">
      <div className="head">
        <div><h3>{s.title}</h3><p>{s.kind}</p></div>
        {s.back && <Button variant="outline" size="sm" onClick={s.back}>Whole crisis</Button>}
      </div>
      <div><strong className="big">{euro(b.to)}</strong><span className="muted">/MWh · {s.baseName}: {euro(b.from)}</span></div>
      <div className="caption">What moved it from {s.baseName}, €/MWh</div>
      <svg width={width} height={rows.length * ROW} role="img" aria-label={rows.map((r) => `${r.name} ${r.value}`).join(", ")}>
        {rows.map((r, i) => (
          <g key={i} transform={`translate(0,${i * ROW})`}>
            <text y={12} fontWeight={r.total ? 600 : 400} style={{ fill: "var(--head)" }}>
              <tspan>{r.name}</tspan><tspan dx={8} style={{ fill: "var(--muted-foreground)" }}>{r.calc}</tspan>
            </text>
            <text x={width - 2} y={12} textAnchor="end" fontWeight={600} style={{ fill: "var(--head)" }}>{r.value}</text>
            <line x1={x(r.from)} x2={x(r.to)} y1={21} y2={21} stroke={r.total ? INK.average : "var(--muted-foreground)"} strokeWidth={4} />
            <circle cx={x(r.to)} cy={21} r={4} fill={INK.average} />
          </g>
        ))}
      </svg>
      <table><tbody>{lines.map((l, i) => <tr key={i} className={i ? "" : "years"}>{l.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>
      {s.extra !== undefined && <p>Demand cost about €{amount(s.extra)} billion more than at the {s.baseName} price.</p>}
      <p className="from" style={{ borderColor: VARS.imports.color }}>Most imports from: {top.map((d) => `${d.c} ${amount(d.v)}`).join(" · ")} GWh/day</p>
    </div>
  );
}

const ENTRIES = [
  { id: "priceMonth", label: "Monthly average", color: INK.average, shape: "line" as const },
  { id: "priceHigh", label: "Highest day in month", color: INK.day, shape: "thin" as const },
  { id: "system", label: "Supply and demand alone (estimate)", color: INK.average, shape: "dash" as const },
];

export function Prices({ data: a }: { data: Analysis }) {
  const sel = useSelection();
  const window = useContext(Linked)?.narrow ?? null;
  const line = sel.num("line", a.start), off = sel.set("off"), year = sel.year;
  const asked = sel.get("month");
  const chosen = a.months.some((m) => m.key === asked) ? asked : null;
  const [at, setAt] = useState<At | null>(null);
  const [seen, setSeen] = useState(chosen);
  if (seen !== chosen) { setSeen(chosen); setAt(null); } // another set of days: forget the pointed date
  const choose = (key: string) => setParams({ month: chosen === key ? null : key });
  const crisis = crisisAt(a, line);
  const calm = `${monthName(new Date(a.before[0].t)).slice(0, 3)}–${monthName(new Date(a.before[a.before.length - 1].t))}`;

  const subject = (): Subject => {
    const day = at?.grain === "day" ? a.rows.find((r) => r.t === at.t) : undefined;
    const key = at ? monthKey(at.t) : chosen;
    const main = crisis.main;
    const back = at || chosen ? () => { setAt(null); setParams({ month: null }); } : undefined;
    if (day) {
      const days = a.rows.filter((r) => monthKey(r.t) === monthKey(day.t));
      return { title: dayName(new Date(day.t)), kind: "One day", days: [day], base: days, baseName: `${month(monthKey(day.t))} average`, beta: sensitivity(days), above: null, back };
    }
    const stretch = window ? a.rows.filter((r) => r.t >= window[0] && r.t < window[1]) : null;
    if (stretch && !at && !chosen) {
      const first = stretch[0].t, last = stretch[stretch.length - 1].t;
      return { title: `${monthName(new Date(first))} – ${monthName(new Date(last))}`, kind: "The linked period", days: stretch, base: a.before, baseName: calm, beta: a.beta, above: line };
    }
    if (key || !main) {
      const k = key ?? a.months[a.months.length - 1].key;
      const inside = main && k >= main.first.key && k <= main.last.key;
      return { title: month(k), kind: inside ? "A month of the crisis" : "A month outside the crisis", days: a.rows.filter((r) => monthKey(r.t) === k), base: a.before, baseName: calm, beta: a.beta, above: line, back };
    }
    return {
      title: `${month(main.first.key)} – ${month(main.last.key)}`, kind: "The whole crisis",
      days: main.days, base: a.before, baseName: calm, beta: a.beta, above: line, extra: main.extra,
    };
  };

  const shared = { a, crisis, at, move: setAt, choose };
  return (
    <>
      <PageBar aside={<Legend items={ENTRIES} hidden={off} onToggle={(id) => setParams({ off: toggled(off, id, ENTRIES.map((e) => e.id)) })} />} />
      <Grid tab="prices" panels={[
        { id: "price", title: "Day-ahead price", unit: "€/MWh", legend: <Legend items={ENTRIES.filter((e) => !off.includes(e.id))} />,
          body: <Fill>{(size) => <Price {...size} {...shared} window={window} line={line} chosen={chosen} off={off} year={year} />}</Fill> },
        { id: "facts", title: "Breakdown",
          tools: chosen ? <Button variant="outline" size="sm" onClick={() => setParams({ tab: "trade", months: `${chosen}:${chosen}`, year: null, month: null }, { push: true })}>Trade in {month(chosen)} →</Button> : undefined,
          body: <Fill className="scroll">{({ width }) => <Breakdown width={width - 2} s={subject()} />}</Fill> },
        ...FRAMES.map((f) => ({
          id: f.id, title: f.title, unit: chosen ? `${f.unit} · ${month(chosen)}` : f.unit,
          body: <Fill>{(size) => <Frame {...size} {...shared} window={window} frame={f} chosen={chosen} />}</Fill>,
        })),
      ]} />
    </>
  );
}
