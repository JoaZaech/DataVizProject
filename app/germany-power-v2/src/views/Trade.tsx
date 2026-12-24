// Trade with the neighbours. Overview: net balance by year and month, and the neighbours ranked for the chosen months.
// Analysis: what went with the imports in those months.
import * as d3 from "d3";
import { useContext, useMemo, useRef, useState } from "react";
import { yearsIn } from "../metrics/period";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Fill, Svg, YAxis, linear, textWidth, type Domain, type Size } from "../components/chart";
import { Legend, PageBar, Segmented } from "../components/controls";
import { Grid } from "../components/Grid";
import { tip } from "../components/tooltip";
import { INK, VARS } from "../colors";
import type { Data } from "../data";
import { SUPPLY, change, detail, made, monthsIn, monthsName, periodName, shifted, windowPartners, within, type Change, type Range, type Source, type Step, type Grain } from "../metrics/analysis";
import { signed, twh } from "../metrics/format";
import { extentsOf, partnersOf, ranked, withZero, type Measure, type Month, type Partner, type YearNet } from "../metrics/q4";
import { Linked } from "../pins";
import { setParams, useSelection } from "../selection";

const side = (v: number) => (v < 0 ? VARS.imports.color : VARS.exports.color);
const whole = (v: number) => Math.round(v).toLocaleString("en-US").replace("-", "−");
const SOURCE: Record<Source, { name: string; color: string }> = {
  wind: { name: "Wind", color: VARS.wind.color },
  solar: { name: "Solar", color: VARS.solar.color },
  water: { name: "Water + biomass", color: VARS.renewables.color },
  nuclear: { name: "Nuclear", color: VARS.nuclear.color },
  coal: { name: "Coal", color: VARS.coal.color },
  gas: { name: "Gas", color: VARS.gas.color },
  other: { name: "Other", color: INK.other },
};
/** Left of the plot: the half name, then the widest tick the axis can print. */
const gutter = (domain: number[]) => Math.max(46, 28 + d3.max(d3.scaleLinear().domain(domain).nice().domain(), (v) => textWidth(v.toLocaleString("en-US"), 12))!);
const enter = (choose: () => void) => (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); } };

/** `Net exports` above zero, `Net imports` below, along the value axis. A side the axis doesn't have gets no name. */
function HalfNames({ zero, height, domain: [lo, hi] }: { zero: number; height: number; domain: number[] }) {
  return [{ name: "Net exports", at: zero / 2, show: hi > 0 }, { name: "Net imports", at: (zero + height) / 2, show: lo < 0 }]
    .filter((d) => d.show).map((d) => {
      const half = textWidth(d.name, 12) / 2;
      return <text key={d.name} className="muted" textAnchor="middle" transform={`translate(11,${Math.max(half, Math.min(height - half, d.at))}) rotate(-90)`}>{d.name}</text>;
    });
}

function Yearly({ width, height, years, isOn, choose }: Size & { years: YearNet[]; isOn: (year: number) => boolean; choose: (year: number) => void }) {
  const domain = withZero(years.map((d) => d.net));
  const left = gutter(domain), bottom = height - 18;
  const step = (width - left) / years.length;
  const figure = (d: YearNet) => (d.net === null ? "–" : signed(d.net));
  const oneLine = d3.max(years, (d) => textWidth(`${figure(d)} TWh`, 13, 600))! + 6 <= step;
  const room = oneLine ? 18 : 32;
  const y = linear(domain, [bottom - room, room]);
  const wide = Math.min(step * 0.62, 64);
  return (
    <Svg width={width} height={height} label="Net balance by year in TWh" className="moving">
      {years.map((d, i) => isOn(d.year) && <rect key={d.year} fill={INK.area} x={left + i * step} width={step} height={bottom} />)}
      <YAxis scale={y} cross={[left, width]} zero />
      {years.map((d, i) => {
        const at = left + i * step, mid = at + step / 2, end = y(d.net ?? 0), up = (d.net ?? 0) >= 0;
        const lines = d.net === null ? [figure(d)] : oneLine ? [`${figure(d)} TWh`] : [figure(d), "TWh"];
        const first = up ? end - 6 - (lines.length - 1) * 14 : end + 15;
        return (
          <g key={d.year} className="clickable" tabIndex={0} role="button" aria-pressed={isOn(d.year)} aria-label={`${d.year}, ${figure(d)} TWh`}
            onClick={() => choose(d.year)} onKeyDown={enter(() => choose(d.year))}>
            <rect className="slot" x={at} width={step} height={height} />
            <rect x={at + (step - wide) / 2} width={wide} y={y(Math.max(0, d.net ?? 0))} height={Math.abs(end - y(0))} fill={side(d.net ?? 0)} />
            <text className="value" textAnchor="middle" style={isOn(d.year) ? { stroke: INK.area } : undefined}>
              {lines.map((t, k) => <tspan key={k} x={mid} y={first + k * 14}>{t}</tspan>)}
            </text>
            <text className="muted" textAnchor="middle" x={mid} y={height - 3}>{d.year}</text>
          </g>
        );
      })}
      <HalfNames zero={y(0)} height={height} domain={y.domain()} />
    </Svg>
  );
}

const shortMonth = d3.utcFormat("%b %Y");
const EDGE = 6; // px either side of a window edge that grabs it
type Mode = "new" | "move" | "start" | "end";

/** Net balance by month, with a window of months: drag to draw one, drag it to move, its edges to resize. */
function Monthly({ width, height, months, range, choose, chooseYear }: Size & {
  months: Month[]; range: Range; choose: (r: Range) => void; chooseYear: (y: number) => void;
}) {
  const drag = useRef<{ mode: Mode; at: number; from: Range; moved: boolean } | null>(null);
  const [cursor, setCursor] = useState("crosshair");
  const domain = withZero(months.map((d) => d.net));
  const left = gutter(domain), right = width - 2, top = 6, bottom = height - 24;
  const [first, last] = d3.extent(months, (d) => d.year) as Domain;
  const x = d3.scaleUtc([Date.UTC(first, 0, 1), Date.UTC(last + 1, 0, 1)], [left, right]);
  const y = linear(domain, [bottom, top]);
  const start = (year: number) => x(Date.UTC(year, 0, 1));
  const span = (year: number) => start(year + 1) - start(year);
  const gap = 3;
  const slot = (d: Month) => (span(d.year) - 2 * gap) / 12;
  const at = (d: Month) => start(d.year) + gap + (d.month - 1) * slot(d);
  const ids = months.map((m) => m.id);
  const [from, to] = range.map((id) => months[ids.indexOf(id)]);
  const a = at(from), b = at(to) + slot(to);
  const px = (e: React.PointerEvent) => e.clientX - (e.currentTarget as SVGElement).ownerSVGElement!.getBoundingClientRect().left;
  const under = (p: number) => Math.max(0, Math.min(months.length - 1, d3.bisector((d: Month) => at(d)).right(months, p) - 1));
  const inner = Math.min(EDGE, (b - a) / 4);
  const grab = (p: number): Mode =>
    p >= a - EDGE && p <= a + inner ? "start" : p >= b - inner && p <= b + EDGE ? "end" : p > a && p < b && monthsIn(range) < ids.length ? "move" : "new";
  return (
    <Svg width={width} height={height} label="Net balance by month in TWh">
      <rect fill={INK.area} x={a} y={top} width={b - a} height={bottom - top} />
      <YAxis scale={y} cross={[left, right]} zero />
      {d3.range(first, last + 1).map((year) => <line key={year} className="gridline" x1={start(year)} x2={start(year)} y1={top} y2={bottom} />)}
      {months.map((d) => (
        <rect key={d.id} x={at(d) + slot(d) * 0.1} width={Math.max(1, slot(d) * 0.8)} y={y(Math.max(0, d.net ?? 0))}
          height={Math.abs(y(d.net ?? 0) - y(0))} fill={side(d.net ?? 0)} />
      ))}
      {[a, b].map((v, i) => <rect key={i} className="handle-edge" x={v - 1} y={top} width={2} height={bottom - top} />)}
      {d3.range(first, last + 1).map((year) => (
        <g key={year} className="clickable" tabIndex={0} role="button" aria-label={`${year}`} onClick={() => chooseYear(year)} onKeyDown={enter(() => chooseYear(year))}>
          <rect className="slot" x={start(year) + gap} y={bottom} width={Math.max(0, span(year) - 2 * gap)} height={height - bottom} />
          <text className="muted" x={start(year) + span(year) / 2} y={bottom + 18} textAnchor="middle">{year}</text>
        </g>
      ))}
      <HalfNames zero={y(0)} height={height} domain={y.domain()} />
      <rect className="hit" style={{ cursor }} x={left} y={top} width={right - left} height={bottom - top} tabIndex={0} role="slider"
        aria-label="Chosen months. Arrow keys move them, Shift with arrow keys changes the length." aria-valuenow={ids.indexOf(range[0])} aria-valuetext={periodName(range)}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { mode: grab(px(e)), at: under(px(e)), from: range, moved: false };
        }}
        onPointerMove={(e) => {
          const i = under(px(e)), d = months[i], held = drag.current;
          const mode = held?.mode ?? grab(px(e));
          setCursor(mode === "move" ? (held ? "grabbing" : "grab") : mode === "new" ? "crosshair" : "ew-resize");
          if (held && (held.moved || i !== held.at)) {
            held.moved = true;
            const next = held.mode === "new" ? ([ids[held.at], ids[i]].sort() as Range) : shifted(ids, held.from, held.mode, i - held.at);
            if (next.join() !== range.join()) choose(next);
            return tip(periodName(next), e);
          }
          tip([["Month", "Imports (TWh)", "Exports (TWh)", "Net balance (TWh)"],
            [shortMonth(new Date(Date.UTC(d.year, d.month - 1, 1))), twh(d.imports), twh(d.exports), d.net === null ? "–" : signed(d.net)]], e);
        }}
        onPointerUp={(e) => {
          const held = drag.current;
          if (!held) return;
          const i = under(px(e));
          drag.current = null;
          if (!held.moved && i === held.at) choose([ids[i], ids[i]]); // a click is one month
        }}
        onPointerCancel={() => { drag.current = null; }}
        onPointerLeave={() => tip(null)}
        onKeyDown={(e) => {
          const by = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key];
          if (!by) return;
          e.preventDefault();
          choose(shifted(ids, range, e.shiftKey ? "end" : "move", by));
        }} />
    </Svg>
  );
}

const MEASURE = { imports: "Imports", exports: "Exports", net: "Net balance" };

/** One ranked list of neighbours. `perTwh` is shared, so a bar means the same length in all three. */
function Ranking({ width, height, measure, list, range, period, echo, setEcho }: Size & {
  measure: Measure; list: Partner[]; range: Domain; period: string; echo: string | null; setEcho: (n: string | null) => void;
}) {
  const order = ranked(list, measure).map((p) => p.name);
  const nice = d3.scaleLinear().domain(range).nice(5).domain() as Domain;
  const label = textWidth(measure === "net" ? `${signed(range[0])} TWh` : `${twh(range[1])} TWh`);
  const names = d3.max(list, (p) => textWidth(p.name, 13, 600))! + 8;
  const [lo, hi] = range, [from, to] = nice;
  const most = (span: number, room: number) => {
    const spare = lo - from;
    if (lo >= 0 || (room / span) * spare >= label + 4) return room / span;
    return (room - label - 4) / (span - spare);
  };
  const perTwh = Math.max(0.2, Math.min(most(to - from, width - names - 8), most(hi - from, width - names - label - 4)));
  const bottom = height - 22, row = bottom / list.length, thick = Math.min(row * 0.7, 18);
  const zeroAt = names + Math.max(0, lo < 0 ? label + 4 - (lo - from) * perTwh : 0);
  const x = d3.scaleLinear(nice, [zeroAt, zeroAt + (to - from) * perTwh]);
  return (
    <Svg width={width} height={height} label={`${MEASURE[measure]} by neighbour in ${period}, TWh`} className="moving">
      {x.ticks(5).map((t) => (
        <g key={t}>
          <line className={t === 0 ? "zero" : "gridline"} x1={x(t)} x2={x(t)} y1={0} y2={bottom} />
          <text className="muted" x={x(t)} y={bottom + 16} textAnchor="middle">{t.toLocaleString("en-US").replace("-", "−")}</text>
        </g>
      ))}
      {list.map((p) => {
        const v = p[measure];
        return (
          <g key={p.name} className={`row ${echo === p.name ? "echo" : ""}`} style={{ transform: `translate(0px,${order.indexOf(p.name) * row}px)` }}
            onPointerEnter={() => setEcho(p.name)} onPointerLeave={() => setEcho(null)}>
            <rect className="back" width={width} height={row} />
            <text className="name" x={0} y={row / 2} dy=".35em">{p.name}</text>
            <rect x={Math.min(x(0), x(v))} width={Math.abs(x(v) - x(0))} y={(row - thick) / 2} height={thick} fill={measure === "net" ? side(p.net) : VARS[measure].color} />
            <text x={x(v) + (v < 0 ? -4 : 4)} y={row / 2} dy=".35em" textAnchor={v < 0 ? "end" : "start"}>{measure === "net" ? signed(p.net) : twh(v)} TWh</text>
          </g>
        );
      })}
    </Svg>
  );
}

/** How it happened: what Germany used and made, the gap between them, and under it what was traded. */
function Course({ width, height, grain, steps }: Size & { grain: Grain; steps: Step[] }) {
  const [hover, setHover] = useState<Step | null>(null);
  const left = 56, right = width - 4, bottom = height - 22;
  const unit = { Day: d3.utcDay, Week: d3.utcMonday, Month: d3.utcMonth }[grain];
  const end = unit.offset(steps[steps.length - 1].date, 1);
  const x = d3.scaleUtc([steps[0].date, end], [left, right]);
  const spanOf = (d: Step) => x(unit.offset(d.date, 1)) - x(d.date);
  const wide = (d: Step) => Math.max(1, spanOf(d) - 1);
  const mid = (d: Step) => x(d.date) + wide(d) / 2;
  // the key wraps under the first title on a narrow panel
  let keyAt = 0, keyLine = 0;
  const key = [
    { name: "Used in Germany", color: "var(--head)", solid: false }, { name: "Made in Germany", color: "#767676", solid: false },
    { name: "Made more than used", color: side(1), solid: true }, { name: "Used more than made", color: side(-1), solid: true },
  ].map((k) => {
    const w = textWidth(k.name, 12) + 22;
    if (keyAt && left + keyAt + w > right) { keyAt = 0; keyLine++; }
    const placed = { ...k, x: left + keyAt, y: 24 + keyLine * 16 };
    keyAt += w + 16;
    return placed;
  });
  const top = 24 + (keyLine + 1) * 16 + 6, split = bottom * 0.64;
  const values = steps.flatMap((d) => [d.demand, made(d)]);
  const power = linear([d3.min(values)! * 0.95, d3.max(values)!], [split - 10, top], 4);
  const nets = steps.map((d) => d.net ?? 0);
  const net = linear([Math.min(0, d3.min(nets)!), Math.max(0, d3.max(nets)!)], [bottom, split + 28], 4);
  const step = (value: (d: Step) => number) =>
    d3.line<Step>().x((d) => x(d.date)).y((d) => power(value(d))).curve(d3.curveStepAfter)([...steps, { ...steps[steps.length - 1], date: end }]) ?? "";
  const fits = Math.max(2, Math.floor((right - left) / 80));
  const ticks = (grain === "Month" ? steps.map((s) => s.date).filter((_, i) => i % Math.ceil(steps.length / fits) === 0) : x.ticks(fits)).filter((d) => d < end);
  const format = d3.utcFormat(grain === "Month" ? "%b %y" : "%-d %b");
  const full = d3.utcFormat(grain === "Month" ? "%b %Y" : "%-d %b %Y");
  return (
    <Svg width={width} height={height} label="Electricity used and made in Germany, and what was traded">
      <YAxis scale={power} cross={[left, right]} ticks={4} />
      <YAxis scale={net} cross={[left, right]} ticks={4} zero />
      <text className="value" x={left} y={14}>Electricity used and made in Germany, GWh a day</text>
      {key.map((k) => (
        <g key={k.name} transform={`translate(${k.x},${k.y})`}>
          <rect width={16} y={k.solid ? 1 : 5} height={k.solid ? 11 : 3} fill={k.color} fillOpacity={k.solid ? 0.35 : 1} />
          <text className="muted" x={20} y={10}>{k.name}</text>
        </g>
      ))}
      <text className="value" x={left} y={split + 18}>The difference is traded: exports (up) and imports (down)</text>
      {steps.map((d) => (
        <rect key={+d.date} x={x(d.date)} width={spanOf(d)} y={power(Math.max(d.demand, made(d)))} height={Math.abs(power(d.demand) - power(made(d)))}
          fill={side(made(d) - d.demand)} fillOpacity={0.35} />
      ))}
      <path fill="none" stroke="#767676" strokeWidth={2} d={step(made)} />
      <path fill="none" stroke="var(--head)" strokeWidth={2} d={step((d) => d.demand)} />
      {steps.map((d) => (
        <rect key={+d.date} x={x(d.date)} width={wide(d)} y={net(Math.max(0, d.net ?? 0))} height={Math.abs(net(d.net ?? 0) - net(0))} fill={side(d.net ?? 0)} />
      ))}
      {ticks.map((d) => <text key={+d} className="muted" textAnchor="middle" x={grain === "Month" ? (x(d) + x(unit.offset(d, 1))) / 2 : x(d)} y={bottom + 16}>{format(d)}</text>)}
      {hover && <line stroke="var(--muted-foreground)" x1={mid(hover)} x2={mid(hover)} y1={top} y2={bottom} />}
      <rect className="hit" x={left} width={Math.max(0, right - left)} height={bottom}
        onPointerMove={(e) => {
          const t = x.invert(d3.pointer(e, e.currentTarget.ownerSVGElement)[0]);
          const d = steps[Math.max(0, d3.bisector((s: Step) => s.date).right(steps, t) - 1)];
          setHover(d);
          tip([[grain === "Week" ? `Week of ${full(d.date)}` : full(d.date), "GWh a day"], ["Used", whole(d.demand)], ["Made", whole(made(d))],
            [(d.net ?? 0) < 0 ? "Imported" : "Exported", whole(Math.abs(d.net ?? 0))]], e);
        }}
        onPointerLeave={() => { setHover(null); tip(null); }} />
    </Svg>
  );
}

interface Pair { name: string; note: string; bars: { label: string; value: number; color: string }[] }

/** Two bars side by side, before and now, with one plain sentence under each pair. */
function Pairs({ width, height, label, pairs, format }: Size & { label: string; pairs: Pair[]; format: (v: number) => string }) {
  const bars = pairs.flatMap((p) => p.bars);
  const left = d3.max(bars, (b) => textWidth(b.label, 12))! + 10;
  const figure = d3.max(bars, (b) => textWidth(format(b.value), 13, 600))! + 8;
  const x = d3.scaleLinear([0, d3.max(bars, (b) => b.value) || 1], [left, width - figure]);
  const each = Math.min(120, height / pairs.length), thick = Math.min(24, (each - 46) / 2);
  return (
    <Svg width={width} height={height} label={label}>
      {pairs.map((p, g) => (
        <g key={p.name} transform={`translate(0,${g * each})`}>
          <text className="value" y={14}>{p.name}</text>
          {p.bars.map((b, i) => {
            const top = 20 + i * (thick + 4);
            return (
              <g key={b.label}>
                <rect x={left} y={top} height={thick} width={Math.max(0, x(b.value) - left)} fill={b.color} />
                <text className="muted" y={top + thick / 2} dy=".35em">{b.label}</text>
                <text className="value" x={x(b.value) + 6} y={top + thick / 2} dy=".35em">{format(b.value)}</text>
              </g>
            );
          })}
          <text className="muted" y={20 + (p.bars.length - 1) * (thick + 4) + thick + 16}>{p.note}</text>
        </g>
      ))}
    </Svg>
  );
}

/** What Germany made, source by source: the same months before (grey) and now (the source's hue). */
function Made({ width, height, c, names }: Size & { c: Change; names: [string, string] }) {
  const way = Math.sign(d3.sum(SUPPLY, (k) => c.now[k] - c.before[k])) || 1;
  const rows = d3.sort(SUPPLY.map((k) => ({ id: k, ...SOURCE[k], before: c.before[k], now: c.now[k], change: c.now[k] - c.before[k] })), (r) => -way * r.change);
  const left = textWidth("Water + biomass", 13, 600) + 10, column = textWidth("change", 12) + 14;
  const x = d3.scaleLinear([0, d3.max(rows, (r) => Math.max(r.before, r.now)) || 1], [left, width - column - textWidth("0,000", 12) - 8]);
  const head = 26, each = Math.min(48, (height - head) / rows.length), thick = Math.min(14, (each - 8) / 2);
  return (
    <Svg width={width} height={height} label="Electricity made in Germany by source, before and now, GWh a day">
      <text className="muted" y={11}>Grey: same months 2021–22 · colour: {names[1]}</text>
      <text className="muted" textAnchor="end" x={width - 2} y={width > 480 ? 11 : head - 2}>change</text>
      {rows.map((r, i) => (
        <g key={r.id} style={{ transform: `translate(0px,${head + i * each + 4}px)` }}
          onPointerMove={(e) => tip([[r.name, "GWh a day"], [names[0], whole(r.before)], [names[1], whole(r.now)]], e)} onPointerLeave={() => tip(null)}>
          <rect className="slot" width={width} height={each} />
          <text className="value" y={thick} dy=".35em">{r.name}</text>
          <rect x={left} height={thick} width={Math.max(0, x(r.before) - left)} fill={INK.context} />
          <rect x={left} y={thick + 1} height={thick} width={Math.max(0, x(r.now) - left)} fill={r.color} />
          <text className="muted" x={x(r.before) + 5} y={thick / 2} dy=".35em">{whole(r.before)}</text>
          <text className="muted" x={x(r.now) + 5} y={thick * 1.5 + 1} dy=".35em">{whole(r.now)}</text>
          <text className={`value ${Math.round(r.change) < 0 ? "less" : Math.round(r.change) > 0 ? "more" : ""}`} textAnchor="end" x={width - 2} y={thick} dy=".35em">
            {Math.round(r.change) > 0 ? "+" : ""}{whole(r.change)}
          </text>
        </g>
      ))}
    </Svg>
  );
}


function MonthPicker({ label, value, ids, onChange }: { label: string; value: string; ids: string[]; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger size="sm" aria-label={label} className="bg-card"><SelectValue /></SelectTrigger>
        <SelectContent>{ids.map((id) => <SelectItem key={id} value={id}>{periodName([id, id])}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}

export function Trade({ data }: { data: Data["trade"] }) {
  const sel = useSelection();
  const { rows, days, years, months } = data;
  const narrow = useContext(Linked)?.narrow;
  const inView = <T extends { year: number }>(all: T[]) => (narrow ? all.filter((d) => yearsIn(narrow).includes(d.year)) : all);
  const ids = months.map((m) => m.id);
  const all: Range = [ids[0], ids[ids.length - 1]];
  // the chosen months: a window drawn here, else the year chosen for the app, else the latest year
  const own = sel.get("months")?.split(":");
  const latest = sel.year ?? years[years.length - 1].year;
  const range: Range = own && own.every((m) => ids.includes(m)) ? (own as Range) : [`${latest}-01`, `${latest}-12`];
  const [from, to] = range;
  const choose = (r: Range) => setParams({ months: `${r[0]}:${r[1]}`, year: null });
  const chooseYear = (year: number) => setParams({ year, months: null });
  const analysis = sel.get("sub") === "analysis";
  const length = monthsIn(range), name = periodName(range);
  const [echo, setEcho] = useState<string | null>(null);
  const extents = useMemo(() => extentsOf(windowPartners(rows, months.map((m) => m.id), length)), [rows, months, length]);
  const list = useMemo(() => partnersOf(within(rows, [from, to])), [rows, from, to]);
  const isOn = (year: number) => length < ids.length && from <= `${year}-01` && to >= `${year}-12`;

  const c = useMemo(() => change(days, [from, to]), [days, from, to]);
  const names: [string, string] = ["2021–22", c.months.length === length ? name : monthsName(c.months)];
  const { grain, steps } = useMemo(() => detail(days, [from, to]), [days, from, to]);
  const bars = [["Same months, 2021–22", c.before], [names[1], c.now]] as const;
  const key = <Legend items={[{ id: "exports", label: VARS.exports.label, color: VARS.exports.color }, { id: "imports", label: VARS.imports.label, color: VARS.imports.color }]} />;

  return (
    <>
      <PageBar aside={!analysis && key}>
        <Segmented label="Show" value={analysis ? "analysis" : "overview"} onChange={(v) => setParams({ sub: v === "analysis" ? v : null })}
          options={[{ value: "overview", label: "Balance" }, { value: "analysis", label: "What went with it" }]} />
        {analysis ? <span className="muted">{name}</span> : (
          <>
            <MonthPicker label="From" value={from} ids={ids} onChange={(v) => choose([v, to].sort() as Range)} />
            <MonthPicker label="To" value={to} ids={ids} onChange={(v) => choose([from, v].sort() as Range)} />
            <Button variant={length === ids.length ? "default" : "outline"} size="sm" onClick={() => choose(all)}>All months</Button>
          </>
        )}
      </PageBar>
      {!analysis ? (
        <Grid key="trade" tab="trade" panels={[
          { id: "yearly", title: "Net balance by year", unit: "TWh per year", legend: key, body: <Fill>{(s) => <Yearly {...s} years={inView(years)} isOn={isOn} choose={chooseYear} />}</Fill> },
          { id: "monthly", title: "Net balance by month", unit: "TWh per month", legend: key,
            body: <Fill>{(s) => <Monthly {...s} months={inView(months)} range={range} choose={choose} chooseYear={chooseYear} />}</Fill> },
          ...(["imports", "exports", "net"] as const).map((m) => ({
            id: m, title: `${MEASURE[m]} ${name}`, unit: "TWh",
            body: <Fill>{(s) => <Ranking {...s} measure={m} list={list} range={m === "net" ? extents.net : extents.gross} period={name} echo={echo} setEcho={setEcho} />}</Fill>,
          })),
        ]} />
      ) : (
        <>
          <Grid key="analysis" tab="analysis" panels={[
            { id: "course", title: `How it happened: ${name}`, unit: `${grain.toLowerCase()} by ${grain.toLowerCase()}`,
              body: <Fill>{(s) => <Course {...s} grain={grain} steps={steps} />}</Fill> },
            { id: "balance", title: "Electricity used and made", unit: "GWh a day",
              body: <Fill>{(s) => <Pairs {...s} label="Electricity used and made in Germany, before and now, GWh a day" format={whole}
                pairs={bars.map(([n, v]) => ({ name: n, note: v.net === null ? "" : `${v.net < 0 ? "Bought" : "Sold"} ${whole(Math.abs(v.net))} a day ${v.net < 0 ? "from" : "to"} neighbours`,
                  bars: [{ label: "Used", value: v.demand, color: INK.average }, { label: "Made", value: made(v), color: INK.other }] }))} />}</Fill> },
            { id: "sources", title: "Made in Germany, by source", unit: "GWh a day",
              body: <Fill>{(s) => <Made {...s} c={c} names={names} />}</Fill> },
            { id: "price", title: "Price of power", unit: "€ per MWh",
              body: <Fill>{(s) => <Pairs {...s} label="Day-ahead price, Germany and neighbours, euros per MWh" format={(v) => `€${whole(v)}`}
                pairs={bars.map(([n, v]) => {
                  const gap = Math.round(v.priceDE ?? 0) - Math.round(v.priceNb ?? 0);
                  return { name: n, note: gap === 0 ? "Same price as next door" : `Germany €${Math.abs(gap)} ${gap > 0 ? "dearer" : "cheaper"} than next door`,
                    bars: [{ label: "Germany", value: v.priceDE ?? 0, color: INK.average }, { label: "Neighbours", value: v.priceNb ?? 0, color: INK.context }] };
                })} />}</Fill> },
          ]} />
        </>
      )}
    </>
  );
}
