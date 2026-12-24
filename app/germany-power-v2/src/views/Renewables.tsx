// Renewables: share of generation with its 12-month means, TWh by source underneath, a navigator and a card.
import * as d3 from "d3";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Clip, Fill, Limit, Svg, TimeAxis, YAxis, linear, type Domain, type Size } from "../components/chart";
import { Legend, PageBar } from "../components/controls";
import { Grid } from "../components/Grid";
import { INK, PERIOD, VARS } from "../colors";
import type { Data } from "../data";
import { MIN_SPAN, countOver, grainFor, keep, shareRange, trend, within, type Grain, type Period } from "../metrics/q1";
import { setParams, toggled, useSelection } from "../selection";
import { Linked } from "../pins";

const C = {
  monthly: "#5DAE8B", trailing: VARS.renewables.color, conventional: VARS.conventional.color,
  wind: VARS.wind.color, solar: VARS.solar.color, other: VARS.otherRenewable.color,
};
type PartId = "wind" | "solar" | "other";
const PARTS: { id: PartId; label: string; color: string }[] = [
  { id: "wind", label: VARS.wind.label, color: C.wind },
  { id: "solar", label: VARS.solar.label, color: C.solar },
  { id: "other", label: VARS.otherRenewable.label, color: C.other },
];
const picked = (off: string[]) => PARTS.filter((p) => !off.includes(p.id));
const named = (off: string[]) => {
  const on = picked(off).map((p) => p.label);
  return on.length === PARTS.length ? VARS.renewables.label : on.map((l, i) => (i ? l.toLowerCase() : l)).join(" + ") || "No renewables";
};
// a period's value holds for the whole period, so the first and last reach the ends of the data: no gap at the sides
const edged = <T extends { t: number }>(all: T[]): T[] => [{ ...all[0], t: PERIOD[0] }, ...all, { ...all[all.length - 1], t: PERIOD[1] }];
const utc = d3.utcFormat;
const NAME: Record<Grain, (t: number) => string> = {
  day: (t) => utc("%-d %b %Y")(new Date(t)),
  week: (t) => `Week of ${utc("%-d %b %Y")(new Date(t))}`,
  month: (t) => utc("%b %Y")(new Date(t)),
};
const pct = (v: number) => `${v.toFixed(1)} %`;
const twh = (v: number) => `${v.toFixed(v < 10 ? 2 : 1)} TWh`;
const LEFT = 58, RIGHT = 8, DATES = 24, NAV = 34;

/** Every figure that depends on which sources are ticked. */
function compared(all: Data["renewables"], off: string[]) {
  const set = new Set(off);
  const periods: Record<Grain, Period[]> = { day: keep(all.day, set), week: keep(all.week, set), month: keep(all.month, set) };
  const trendOf = trend(periods.month);
  return { periods, trend: trendOf, mean: edged(trendOf), scale: shareRange(periods.day, trendOf) };
}
type Compared = ReturnType<typeof compared>;

export function Renewables({ data }: { data: Data["renewables"] }) {
  const sel = useSelection();
  const limit = sel.num("limit", 50), off = sel.set("off");
  const offKey = off.join(",");
  const figures = useMemo(() => compared(data, offKey.split(",").filter(Boolean)), [data, offKey]);
  const span = (year: number | null): Domain => (year ? [Date.UTC(year, 0, 1), Date.UTC(year + 1, 0, 1)] : [...PERIOD]);
  const [own, setView] = useState<Domain>(() => span(sel.year));
  const link = useContext(Linked); // a linked tile on the board: its zoom is the board's
  const view: Domain = link?.window ? within(link.window, PERIOD) : own;
  const [cursor, setCursor] = useState(PERIOD[1]);
  const [shareZoom, setShareZoom] = useState<Domain | null>(null);
  // the year chosen for the app is the stretch shown here; zooming from there stays local
  const [seen, setSeen] = useState(sel.year);
  if (seen !== sel.year) { setSeen(sel.year); setView(span(sel.year)); }

  const show = (next: Domain) => (link ? link.show(within(next, PERIOD)) : setView(within(next, PERIOD)));
  const grain = grainFor(view[1] - view[0]);
  const visible = figures.periods[grain].filter((p) => p.t >= view[0] && p.t <= view[1]);
  const at = visible.length ? Math.max(visible[0].t, Math.min(visible[visible.length - 1].t, cursor)) : cursor;
  const current = figures.periods[grain][d3.leastIndex(figures.periods[grain], (p) => Math.abs(p.t - at))!];
  const zoom = (k: number, about = (view[0] + view[1]) / 2) => show([about - (about - view[0]) * k, about + (view[1] - about) * k]);
  const full = view[0] <= PERIOD[0] && view[1] >= PERIOD[1];

  const name = named(off);
  const legend = [
    { id: "monthly", label: name, color: C.monthly, shape: "line" as const },
    { id: "trailing", label: `${name}, 12-month mean`, color: C.trailing, shape: "line" as const },
    { id: "conventional", label: "Conventional, 12-month mean", color: C.conventional, shape: "line" as const },
    ...PARTS.map((p) => ({ ...p, shape: "box" as const })),
    { id: "conventionalTwh", label: "Conventional", color: C.conventional, shape: "line" as const },
  ];
  const unit = picked(off).length === PARTS.length ? "% of generation" : `% of ${[...picked(off).map((p) => p.label.toLowerCase()), "conventional"].join(" + ")}`;

  return (
    <>
      <PageBar aside={<Legend items={legend} hidden={off} onToggle={(id) => setParams({ off: toggled(off, id, legend.map((l) => l.id)) })} />} />
      <Grid tab="renewables" panels={[
        {
          id: "chart", title: "Renewable share and generation", unit,
          legend: <Legend items={legend.filter((l) => !off.includes(l.id))} />,
          tools: (
            <div className="flex gap-1">
              <Button variant="outline" size="sm" aria-label="Zoom out" disabled={full} onClick={() => zoom(1 / 0.6)}>−</Button>
              <Button variant="outline" size="sm" aria-label="Zoom in" disabled={view[1] - view[0] <= MIN_SPAN} onClick={() => zoom(0.6)}>+</Button>
              <Button variant="outline" size="sm" disabled={full && !shareZoom} onClick={() => { if (link?.window) link.show(null); else show([...PERIOD]); setShareZoom(null); }}>Reset zoom</Button>
            </div>
          ),
          body: <Fill>{(size) => (
            <Chart {...size} data={data} figures={figures} off={off} limit={limit} view={view} grain={grain} current={current}
              shareZoom={shareZoom} onShareZoom={setShareZoom} onRead={setCursor} show={show} zoom={zoom} />
          )}</Fill>,
        },
        { id: "card", title: NAME[grain](current.start), unit: twh(current.total), body: <Card p={current} figures={figures} off={off} limit={limit} /> },
      ]} />
    </>
  );
}

function Chart({ width, height, data, figures, off, limit, view, grain, current, shareZoom, onShareZoom, onRead, show, zoom }: Size & {
  data: Data["renewables"]; figures: Compared; off: string[]; limit: number; view: Domain; grain: Grain; current: Period;
  shareZoom: Domain | null; onShareZoom: (d: Domain | null) => void; onRead: (t: number) => void;
  show: (d: Domain) => void; zoom: (k: number, about?: number) => void;
}) {
  const [brush, setBrush] = useState<Domain | null>(null);
  const hit = useRef<SVGRectElement>(null);
  const top = 8, bottom = height - DATES - NAV - 6, right = width - RIGHT;
  const seam = Math.round(top + (bottom - top) * 0.82);
  const on = (id: string) => !off.includes(id);
  const [from, to] = view;
  const near = <T extends { t: number }>(all: T[]) => all.filter((_, i) => (all[i + 1]?.t ?? Infinity) >= from && (all[i - 1]?.t ?? -Infinity) <= to);
  const shown = near(edged(figures.periods[grain]));
  const monthly = near(figures.mean);
  const any = picked(off).length > 0;
  const keys = PARTS.map((p) => p.id).filter(on);
  const stack = d3.stack<Period>().keys(keys)(shown);
  const max = d3.max(shown, (p) => Math.max(d3.sum(keys, (k) => p[k as PartId]), on("conventionalTwh") ? p.conventional : 0)) || 1;
  const x = d3.scaleLinear(view, [LEFT, right]);
  const y = shareZoom ? d3.scaleLinear(shareZoom, [seam, top]) : linear(figures.scale as Domain, [seam, top], 8);
  const v = linear([0, max], [bottom, seam], 3);
  const line = <T,>(rows: T[], px: (d: T) => number, py: (d: T) => number) => d3.line<T>().x(px).y(py).curve(d3.curveMonotoneX)(rows) ?? "";
  const mean = d3.scaleLinear(figures.mean.map((m) => m.t), figures.mean.map((m) => m.value))(current.t);
  const value = { monthly: current.share, trailing: mean, conventional: 100 - mean };
  const cx = x(current.t), inside = cx >= LEFT && cx <= right;

  const px = (e: { clientX: number }) => Math.max(LEFT, Math.min(right, e.clientX - hit.current!.ownerSVGElement!.getBoundingClientRect().left));
  // a wheel listener that may preventDefault has to be attached by hand
  const wheel = useRef<(e: WheelEvent) => void>(() => {});
  wheel.current = (e) => {
    e.preventDefault();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      const by = ((to - from) * e.deltaX) / (right - LEFT);
      show([from + by, to + by]);
    } else zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004), x.invert(px(e)));
  };
  useEffect(() => {
    const el = hit.current!, f = (e: WheelEvent) => wheel.current(e);
    el.addEventListener("wheel", f, { passive: false });
    return () => el.removeEventListener("wheel", f);
  }, []);

  return (
    <Svg width={width} height={height} label="Renewable share of generation in percent, and generation by source in TWh, over time">
      <TimeAxis domain={view} range={[LEFT, right]} cross={[top, bottom]} />
      <YAxis scale={y} cross={[LEFT, right]} ticks={8} format={(n) => `${n} %`} onZoom={onShareZoom} hide={(n) => Math.abs(y(n) - seam) < 9} />
      <YAxis scale={v} cross={[LEFT, right]} ticks={3} zero format={(n) => `${n} TWh`} hide={(n) => Math.abs(v(n) - seam) < 9} />
      <Clip x0={LEFT} x1={right} y0={top} y1={seam}>
        <rect fill={INK.area} opacity={0.5} x={LEFT} width={Math.max(0, right - LEFT)} y={top} height={Math.max(0, y(limit) - top)} />
        {any && on("monthly") && <path fill="none" stroke={C.monthly} strokeWidth={1.3} d={line(shown, (p) => x(p.t), (p) => y(p.share))} />}
        {any && on("conventional") && <path fill="none" stroke={C.conventional} strokeWidth={2} d={line(monthly, (m) => x(m.t), (m) => y(100 - m.value))} />}
        {any && on("trailing") && <path fill="none" stroke={C.trailing} strokeWidth={3} d={line(monthly, (m) => x(m.t), (m) => y(m.value))} />}
      </Clip>
      <Clip x0={LEFT} x1={right} y0={seam} y1={bottom}>
        {stack.map((s) => (
          <path key={s.key} fill={PARTS.find((p) => p.id === s.key)!.color}
            d={d3.area<d3.SeriesPoint<Period>>().curve(d3.curveMonotoneX).x((d) => x(d.data.t)).y0((d) => v(d[0])).y1((d) => v(d[1]))(s) ?? ""} />
        ))}
        {on("conventionalTwh") && <path fill="none" stroke={C.conventional} strokeWidth={1.5} d={line(shown, (p) => x(p.t), (p) => v(p.conventional))} />}
      </Clip>
      <line className="seam" x1={LEFT} x2={right} y1={seam} y2={seam} />
      {inside && <line className="cursor" x1={cx} x2={cx} y1={top} y2={bottom} />}
      {inside && any && (["monthly", "trailing", "conventional"] as const).map((id) => on(id) && y(value[id]) >= top && y(value[id]) <= seam && (
        <circle key={id} className="dot" r={4} cx={cx} cy={y(value[id])} fill={id === "monthly" ? "var(--head)" : C[id]} />
      ))}
      {brush && <rect className="brush" x={Math.min(...brush)} width={Math.abs(brush[1] - brush[0])} y={top} height={bottom - top} />}
      <rect ref={hit} className="hit cross" x={LEFT} y={top} width={Math.max(0, right - LEFT)} height={Math.max(0, bottom + DATES - top)}
        tabIndex={0} role="slider" aria-label="Time: arrows read, plus and minus zoom, Home shows all" aria-valuenow={current.t}
        aria-valuetext={`${NAME[grain](current.start)}, ${named(off).toLowerCase()} ${pct(current.share)}`}
        onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); const a = px(e); setBrush([a, a]); }}
        onPointerMove={(e) => { const a = px(e); onRead(x.invert(a)); if (brush) setBrush([brush[0], a]); }}
        onPointerUp={() => { if (brush && Math.abs(brush[1] - brush[0]) > 8) show(d3.extent(brush.map((b) => x.invert(b))) as Domain); setBrush(null); }}
        onPointerCancel={() => setBrush(null)}
        onDoubleClick={() => show([...PERIOD])}
        onKeyDown={(e) => {
          const step = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key];
          const k = ({ "+": 0.6, "=": 0.6, "-": 1 / 0.6 } as Record<string, number>)[e.key];
          if (step) {
            const all = figures.periods[grain];
            const t = all[Math.max(0, Math.min(all.length - 1, all.indexOf(current) + step))].t;
            onRead(t);
            if (t < from || t > to) show([t - (to - from) / 2, t + (to - from) / 2]);
          } else if (k) zoom(k, current.t);
          else if (e.key === "Home") show([...PERIOD]);
          else return;
          e.preventDefault();
        }} />
      {y(limit) >= top && y(limit) <= seam && (
        <Limit handle scale={y} value={limit} min={0} max={100} step={1} format={(n) => `${n} %`} x0={LEFT} x1={right}
          onChange={(n) => setParams({ limit: n === 50 ? null : n })} />
      )}
      <Navigator data={data} keys={keys} view={view} show={show} top={bottom + DATES + 6} bottom={height - 1} right={right} />
    </Svg>
  );
}

/** The whole period in small, with a window on the visible stretch. d3's brush owns its own group. */
function Navigator({ data, keys, view, show, top, bottom, right }: {
  data: Data["renewables"]; keys: PartId[]; view: Domain; show: (d: Domain) => void; top: number; bottom: number; right: number;
}) {
  const ref = useRef<SVGGElement>(null);
  const x = d3.scaleLinear(PERIOD, [LEFT, right]);
  const rows = edged(data.month);
  const y = d3.scaleLinear([0, d3.max(data.month, (m) => m.total - m.conventional)!], [bottom, top + 3]);
  const latest = useRef({ show, view });
  latest.current = { show, view };
  const brush = useMemo(() => d3.brushX<unknown>(), []);
  useEffect(() => {
    brush.extent([[LEFT, top], [Math.max(LEFT + 1, right), bottom]]).on("brush end", (e: d3.D3BrushEvent<unknown>) => {
      if (!e.sourceEvent) return; // our own brush.move
      const sel = e.selection as Domain | null;
      const scale = d3.scaleLinear(PERIOD, [LEFT, right]);
      if (sel) latest.current.show([scale.invert(sel[0]), scale.invert(sel[1])]);
      else { // a click beside the window brings it there
        const at = scale.invert(d3.pointer(e.sourceEvent, ref.current!.ownerSVGElement)[0]), half = (latest.current.view[1] - latest.current.view[0]) / 2;
        latest.current.show([at - half, at + half]);
      }
    });
    d3.select(ref.current!).call(brush);
  }, [brush, right, top, bottom]);
  useEffect(() => { d3.select(ref.current!).call(brush.move, [x(view[0]), x(view[1])]); });
  return (
    <g className="navigator">
      <rect className="track" x={LEFT} y={top} width={Math.max(0, right - LEFT)} height={bottom - top} />
      <g opacity={0.7}>
        {d3.stack<Period>().keys(keys)(rows).map((s) => (
          <path key={s.key} fill={PARTS.find((p) => p.id === s.key)!.color}
            d={d3.area<d3.SeriesPoint<Period>>().curve(d3.curveMonotoneX).x((d) => x(d.data.t)).y0((d) => y(d[0])).y1((d) => y(d[1]))(s) ?? ""} />
        ))}
      </g>
      <g ref={ref} />
      {view.map((t, i) => <rect key={i} className="grip" x={x(t) - 3} y={top + (bottom - top) / 2 - 9} width={6} height={18} rx={3} />)}
    </g>
  );
}

/** The period under the cursor: a spark bar of its mix, the figures, and how many months are over the limit. */
function Card({ p, figures, off, limit }: { p: Period; figures: Compared; off: string[]; limit: number }) {
  const sources = picked(off).map((s) => ({ ...s, value: p[s.id] }));
  const conventional = { id: "conventional", label: VARS.conventional.label, color: C.conventional, value: p.conventional };
  const parts = [...sources, conventional], name = named(off), months = figures.periods.month;
  const at = Math.max(0, d3.bisector((m: Period) => m.start).right(months, p.t) - 1), mean = figures.trend[at];
  const row = (label: string, a: string, b: string, color?: string, cls = "") => (
    <tr className={cls} key={label}><th scope="row">{color && <i className="swatch" style={{ background: color }} />}{label}</th><td>{a}</td><td>{b}</td></tr>
  );
  const part = (s: { label: string; color: string; value: number }, cls = "") => row(s.label, twh(s.value), pct((100 * s.value) / p.total), s.color, cls);
  let x = 0;
  return (
    <div className="scroll figures">
      <svg className="sparkbar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
        {parts.map((s) => { const w = (100 * s.value) / p.total, rect = <rect key={s.id} x={x} width={w} height={10} fill={s.color} />; x += w; return rect; })}
      </svg>
      <table><tbody>
        {part({ label: name, color: C.trailing, value: p.total - p.conventional }, "sum")}
        {part(conventional, "sum")}
      </tbody></table>
      {sources.length >= 2 && (
        <table className="section">
          <caption>{sources.length === PARTS.length ? "Renewables by source" : "By source"}</caption>
          <tbody>{sources.map((s) => part(s))}</tbody>
        </table>
      )}
      <table className="section">
        <caption>{mean.n}-month mean to {NAME.month(months[at].start)}</caption>
        <tbody>{row(name, "", pct(mean.value), C.trailing)}{row(VARS.conventional.label, "", pct(100 - mean.value), C.conventional)}</tbody>
      </table>
      <table className="section">
        <caption>Months over {limit} %</caption>
        <tbody>
          {row(name, "", `${countOver(months, "share", limit)}`)}
          {!(off.includes("wind") || off.includes("solar") || name === "Wind + solar") && row("Wind + solar", "", `${countOver(months, "windSolar", limit)}`)}
        </tbody>
      </table>
    </div>
  );
}
