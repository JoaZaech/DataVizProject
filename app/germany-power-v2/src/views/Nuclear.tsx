// Supply in the 12 months before and after 15 April 2023: stacked over time, listed by source and country, and the
// picked row as two lines on one calendar axis.
import * as d3 from "d3";
import { useMemo, useState } from "react";
import { Fill, Svg, YAxis, linear, type Domain, type Size } from "../components/chart";
import { Legend, Segmented, PageBar } from "../components/controls";
import { Grid } from "../components/Grid";
import { tip } from "../components/tooltip";
import { INK, VARS } from "../colors";
import type { Data } from "../data";
import { DAY, STACK, WINDOWS, buckets, changes, countryRows, label, sourceRows, utc, zeroDomain, type Bucket, type Change, type Interval, type SeriesId, type SourceId } from "../metrics/q3";
import { setParams, toggled, useSelection } from "../selection";

const level = (v: number | null) =>
  v === null ? "–" : (Math.abs(v) < 0.05 ? 0 : v).toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace("-", "−");
export const signedLevel = (v: number | null) => (v !== null && v >= 0.05 ? `+${level(v)}` : level(v));
const day = (iso: string) => d3.utcFormat("%-d %b %Y")(new Date(utc(iso)));
const span = (first: string, last: string) => (first === last ? day(first) : `${day(first)} – ${day(last)}`);

/** One hue per source (docs/colors.md); parts take their group's hue, countries are net imports. */
export function colour(id: SeriesId): string {
  const r = VARS.renewables.color;
  const hue: Partial<Record<SeriesId, string>> = {
    nuclear: VARS.nuclear.color, coal: VARS.coal.color, lignite: VARS.coal.color, hardCoal: VARS.coal.color, gas: VARS.gas.color,
    otherConv: "#B5ABA3", load: "#333333", netImports: VARS.netImports.color,
    renewables: r, windOn: r, windOff: r, solar: r, hydro: r, biomass: r, pumped: r, otherRen: r,
  };
  return hue[id] ?? VARS.netImports.color;
}

/** Month starts inside a window, as day offsets from its first day. */
function monthTicks(first: string, days: number) {
  const out: { at: number; text: string }[] = [];
  for (let at = 0; at < days - 20; at++) {
    const d = new Date(utc(first) + at * DAY);
    if (d.getUTCDate() === 1) out.push({ at, text: d3.utcFormat("%b")(d) });
  }
  return out;
}

const GAP = 34; // between the two years; the shutdown sits in it

function Supply({ width, height, years, hidden, pick }: Size & { years: Bucket[][]; hidden: string[]; pick: (id: SourceId) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const left = 48, right = width - 4, top = 24, bottom = height - 24;
  const shown = STACK.filter((id) => !hidden.includes(id));
  const stack = d3.stack<Bucket, SourceId>().keys(shown).value((b, id) => b.values[id] ?? 0).offset(d3.stackOffsetDiverging);
  const layers = years.map((list) => stack(list));
  const y = linear(zeroDomain(layers.flat(3), 200), [bottom, top]);
  const w = (right - left - GAP) / 2;
  const days = years.map((list) => list[list.length - 1].to);
  const x0 = [left, left + w + GAP];
  const x = (k: number, d: number) => x0[k] + (d / days[k]) * w;
  const mid = left + w + GAP / 2;
  const pair = hover === null ? null : years.map((list) => list[Math.min(hover, list.length - 1)]);
  return (
    <Svg width={width} height={height} label="Supply per source in GWh/day, the year before and the year after 15 April 2023"
      onPointerLeave={() => { setHover(null); tip(null); }}
      onPointerMove={(e) => {
        const [px, py] = d3.pointer(e);
        const k = px < mid ? 0 : 1;
        const d = ((px - x0[k]) / w) * days[k];
        const i = years[k].findIndex((b) => d >= b.from && d < b.to);
        if (i < 0 || py < top || py > bottom) { setHover(null); return tip(null); }
        setHover(i);
        const [b, a] = years.map((list) => list[Math.min(i, list.length - 1)]);
        tip([
          ["GWh/day", span(b.first, b.last), span(a.first, a.last), "Change"],
          ...[...shown].reverse().concat("load").map((id) => {
            const v = b.values[id], u = a.values[id];
            return [label(id), level(v), level(u), v === null || u === null ? "–" : signedLevel(u - v)];
          }),
        ], e);
      }}>
      <YAxis scale={y} cross={[left, right]} zero />
      {years.map((list, k) => (
        <g key={k}>
          {layers[k].map((s) => (
            <g key={s.key} fill={colour(s.key)} className="clickable" onClick={() => pick(s.key)}>
              {s.map((p) => (
                <rect key={p.data.first} x={x(k, p.data.from)} width={Math.max(0.5, x(k, p.data.to) - x(k, p.data.from) - (list.length > 100 ? 0 : 1))}
                  y={y(p[1])} height={Math.abs(y(p[0]) - y(p[1]))} />
              ))}
            </g>
          ))}
          {monthTicks(WINDOWS[k].first, days[k]).filter((_, i) => i % (x(k, 30) - x(k, 0) < 28 ? 2 : 1) === 0).map((t) => <text key={t.at} className="muted" x={x(k, t.at + 15)} y={bottom + 18} textAnchor="middle">{t.text}</text>)}
          <text className="value" x={x0[k]} y={12}>{`${k ? "After" : "Before"}: ${span(WINDOWS[k].first, WINDOWS[k].last)}`}</text>
        </g>
      ))}
      <line className="zero" x1={mid} x2={mid} y1={2} y2={bottom} />
      <line className="zero" x1={left} x2={right} y1={y(0)} y2={y(0)} />
      {pair?.map((b, k) => <rect key={k} fill="none" stroke="var(--strong)" pointerEvents="none" x={x(k, b.from) - 0.5} width={x(k, b.to) - x(k, b.from)} y={top} height={bottom - top} />)}
    </Svg>
  );
}

interface ListRow extends Change { part: boolean }

function List({ width, height, rows, selected, pick }: Size & { rows: ListRow[]; selected: string; pick: (id: SeriesId) => void }) {
  const head = 20, h = Math.max(18, Math.min(30, (height - head) / rows.length));
  const names = Math.min(150, width * 0.34), num = 56;
  const before = names + num, after = before + num;
  const left = after + 14 + 52, right = width - 52;
  const [lo, hi] = d3.extent([0, ...rows.map((r) => r.change ?? 0)]) as Domain;
  const x = d3.scaleLinear([lo, hi || 1], [left, Math.max(left, right)]);
  const mid = h / 2;
  return (
    <Svg width={width} height={head + rows.length * h} label="Before, after and change in GWh/day">
      <text className="muted" x={before} y={12} textAnchor="end">Before</text>
      <text className="muted" x={after} y={12} textAnchor="end">After</text>
      <text className="muted" x={x(0)} y={12} textAnchor="middle">Change</text>
      {rows.map((d, i) => (
        <g key={d.id} className={`row ${d.part ? "part" : ""}`} transform={`translate(0,${head + i * h})`} tabIndex={0} role="button" aria-pressed={selected === d.id}
          aria-label={`${label(d.id)}: before ${level(d.before)}, after ${level(d.after)}, change ${signedLevel(d.change)} GWh/day`}
          onClick={() => pick(d.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(d.id); } }}>
          <rect className={`back ${selected === d.id ? "picked" : ""}`} width={width} height={h} />
          <text className="name" x={d.part ? 16 : 2} y={mid} dy=".35em">{label(d.id)}</text>
          <text x={before} y={mid} dy=".35em" textAnchor="end">{level(d.before)}</text>
          <text x={after} y={mid} dy=".35em" textAnchor="end">{level(d.after)}</text>
          <rect x={Math.min(x(0), x(d.change ?? 0))} width={Math.abs(x(d.change ?? 0) - x(0))} y={mid - (d.part ? 0.22 : 0.33) * h}
            height={(d.part ? 0.44 : 0.66) * h} fill={colour(d.id)} fillOpacity={d.part ? 0.6 : 1} />
          <text className="change" x={x(d.change ?? 0) + ((d.change ?? 0) < 0 ? -5 : 5)} y={mid} dy=".35em" textAnchor={(d.change ?? 0) < 0 ? "end" : "start"}>{signedLevel(d.change)}</text>
        </g>
      ))}
      <line className="zero" x1={x(0)} x2={x(0)} y1={head} y2={head + rows.length * h} pointerEvents="none" />
    </Svg>
  );
}

function Compare({ width, height, id, years }: Size & { id: SeriesId; years: Bucket[][] }) {
  const [hover, setHover] = useState<number | null>(null);
  const left = 48, right = width - 8, top = 24, bottom = height - 24;
  const all = years.flat().map((b) => b.values[id]);
  const size = d3.max(all, (v) => Math.abs(v ?? 0))!;
  const y = linear(zeroDomain(all, size > 400 ? 200 : size > 100 ? 100 : size > 20 ? 20 : 5), [bottom, top]);
  const x = d3.scaleLinear([0, 366], [left, right]);
  const at = (b: Bucket) => x((b.from + b.to) / 2);
  const stroke = [INK.context, colour(id)];
  const pair = hover === null ? null : years.map((list) => list[Math.min(hover, list.length - 1)]);
  return (
    <Svg width={width} height={height} label={`${label(id)} in GWh/day, the year before and the year after 15 April 2023`}
      onPointerLeave={() => { setHover(null); tip(null); }}
      onPointerMove={(e) => {
        const d = x.invert(d3.pointer(e)[0]);
        const i = years[0].findIndex((b) => d >= b.from && d < b.to);
        if (i < 0) { setHover(null); return tip(null); }
        setHover(i);
        const [b, a] = years.map((list) => list[Math.min(i, list.length - 1)]), v = b.values[id], w = a.values[id];
        tip([[label(id), "GWh/day"], [span(b.first, b.last), level(v)], [span(a.first, a.last), level(w)], ["Change", v === null || w === null ? "–" : signedLevel(w - v)]], e);
      }}>
      <YAxis scale={y} cross={[left, right]} zero />
      {monthTicks(WINDOWS[0].first, 365).map((t) => <text key={t.at} className="muted" x={x(t.at + 15)} y={bottom + 18} textAnchor="middle">{t.text}</text>)}
      {years.map((list, k) => (
        <path key={k} fill="none" stroke={stroke[k]} strokeWidth={years[0].length > 100 ? 1 : 2}
          d={d3.line<Bucket>().defined((b) => b.values[id] !== null).x(at).y((b) => y(b.values[id]!))(list) ?? ""} />
      ))}
      {["Before", "After"].map((name, k) => (
        <g key={name} transform={`translate(${left + k * 80},0)`}>
          <line x2={18} y1={8} y2={8} stroke={stroke[k]} strokeWidth={2} />
          <text className="muted" x={24} y={12}>{name}</text>
        </g>
      ))}
      {pair && (
        <g pointerEvents="none">
          <line x1={at(pair[0])} x2={at(pair[0])} y1={top} y2={bottom} stroke="var(--line)" />
          {pair.map((b, k) => b.values[id] !== null && <circle key={k} cx={at(b)} cy={y(b.values[id]!)} r={3.5} fill={stroke[k]} />)}
        </g>
      )}
    </Svg>
  );
}

export function Nuclear({ data: days }: { data: Data["nuclear"] }) {
  const sel = useSelection();
  const interval = (sel.get("interval") ?? "week") as Interval;
  const row = (sel.get("row") ?? "netImports") as SeriesId;
  const off = sel.set("off");
  const { sources, countries } = useMemo(() => {
    const change = changes(days);
    return {
      sources: sourceRows(change).map((r) => ({ ...change[r.id], part: r.part })),
      countries: countryRows(change).map((id) => ({ ...change[id], part: false })),
    };
  }, [days]);
  const selected = [...sources, ...countries].some((r) => r.id === row) ? row : "netImports";
  const years = useMemo(() => WINDOWS.map((w) => buckets(days, w, interval)), [days, interval]);
  const pick = (id: SeriesId) => setParams({ row: id === "netImports" || id === selected ? null : id });
  const legend = [...STACK].reverse().map((id) => ({ id, label: label(id), color: colour(id) }));
  return (
    <>
      <PageBar aside={<Legend items={legend} hidden={off} onToggle={(id) => setParams({ off: toggled(off, id, [...STACK]) })} />}>
        <Segmented label="Interval" value={interval} onChange={(v) => setParams({ interval: v === "week" ? null : v })}
          options={[{ value: "month", label: "Month" }, { value: "week", label: "Week" }, { value: "day", label: "Day" }]} />
      </PageBar>
      <Grid tab="nuclear" panels={[
        { id: "supply", title: "Supply over time", unit: "GWh/day, mean per day", legend: <Legend items={legend.filter((l) => !off.includes(l.id))} />, body: <Fill>{(s) => <Supply {...s} years={years} hidden={off} pick={pick} />}</Fill> },
        { id: "change", title: "What changed, by source", unit: "GWh/day", body: <Fill className="scroll">{(s) => <List {...s} rows={sources} selected={selected} pick={pick} />}</Fill> },
        { id: "compare", title: `${label(selected)}: before and after`, unit: "GWh/day", body: <Fill>{(s) => <Compare {...s} id={selected} years={years} />}</Fill> },
        { id: "countries", title: "Net imports, by country", unit: "GWh/day", body: <Fill className="scroll">{(s) => <List {...s} rows={countries} selected={selected} pick={pick} />}</Fill> },
      ]} />
    </>
  );
}
