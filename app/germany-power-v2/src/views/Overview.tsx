// One headline figure and its course per page, for the shared period. A row opens its page.
import * as d3 from "d3";
import type { ReactNode } from "react";
import { Fill } from "../components/chart";
import { INK, VARS, YEARS } from "../colors";
import type { Data } from "../data";
import { figures, type FigureId } from "../figures";
import { countOver } from "../metrics/q1";
import { crisisAt } from "../metrics/q2";
import { changes } from "../metrics/q3";
import { twh } from "../metrics/format";
import { partnersOf, ranked } from "../metrics/q4";
import { isLow } from "../metrics/q5";
import { setParams, useSelection } from "../selection";
import { readDef } from "./LowDays";
import { euro, monthName } from "./Prices";
import { signedLevel } from "./Nuclear";

/** A course over time with its scale and years, the chosen period shaded. */
function Spark({ values, times, from, to, color, unit, bars }: {
  values: number[]; times: number[]; from: number; to: number; color: (v: number) => string; unit: string; bars?: boolean;
}) {
  return (
    <Fill>{({ width, height }) => {
      const left = 52, bottom = 16, step = (width - left) / values.length;
      const x = d3.scaleLinear([times[0], times[times.length - 1]], [left + step / 2, width - step / 2]);
      const lo = Math.min(0, d3.min(values)!), hi = Math.max(0, d3.max(values)!);
      const y = d3.scaleLinear([lo, hi], [height - bottom, 8]);
      const at = (t: number) => Math.max(left, Math.min(width, x(t) - step / 2));
      const years = [...new Set(times.map((t) => new Date(t).getUTCFullYear()))];
      return (
        <svg width={width} height={height} aria-hidden="true">
          <rect fill={INK.area} x={at(from)} width={Math.max(2, at(to) - at(from))} height={height - bottom} />
          {(lo < 0 ? [lo, 0, hi] : [0, hi]).map((v) => (
            <g key={v}>
              <line className="gridline" x1={left} x2={width} y1={y(v)} y2={y(v)} />
              <text className="muted" x={left - 6} y={y(v) + 4} textAnchor="end">{d3.format(",.0f")(v)}{v === hi ? unit : ""}</text>
            </g>
          ))}
          {bars
            ? values.map((v, i) => <rect key={i} x={x(times[i]) - step * 0.4} width={step * 0.8} y={y(Math.max(0, v))} height={Math.abs(y(v) - y(0))} fill={color(v)} />)
            : <path fill="none" stroke={color(0)} strokeWidth={1.75} d={d3.line<number>().x((_, i) => x(times[i])).y((v) => y(v))(values) ?? ""} />}
          {years.map((yr) => <text key={yr} className="muted" x={x(times[times.findIndex((t) => new Date(t).getUTCFullYear() === yr)])} y={height - 2}>{yr}</text>)}
        </svg>
      );
    }}</Fill>
  );
}

function Row({ tab, name, label, value, delta, note, chart }: {
  tab: string; name: string; label: string; value: string; delta?: string; note: ReactNode; chart: ReactNode;
}) {
  return (
    <button type="button" className="overview-row" onClick={() => setParams({ tab }, { push: true })} aria-label={`${name}: ${label} ${value}${delta ? `, ${delta}` : ""}. Open`}>
        <h2>{name} <span aria-hidden="true">→</span></h2>
        <div className="kpi"><span className="muted">{label}</span><strong>{value}</strong>{delta && <span className="muted">{delta}</span>}</div>
        <div className="spark">{chart}</div>
        <div className="kpi-note">{note}</div>
    </button>
  );
}

export function Overview({ data }: { data: Data }) {
  const sel = useSelection();
  const now = figures(data, sel.get);
  const year = Number(now.from.slice(0, 4));
  const from = Date.parse(now.from), to = Date.parse(now.to) + 86_400_000;

  const months = data.renewables.month;
  const inYear = months.filter((m) => new Date(m.start).getUTCFullYear() === year);
  const a = data.prices;
  const crisis = crisisAt(a, sel.num("line", a.start)).main;
  const nuclear = changes(data.nuclear);
  const parts = (["nuclear", "coal", "gas", "renewables", "netImports"] as const).map((id) => ({
    id, v: nuclear[id].change!, name: id === "netImports" ? "Net imports" : VARS[id].label, color: VARS[id].color,
  }));
  const reach = d3.max(parts, (p) => Math.abs(p.v))!;
  const { rows, months: trade } = data.trade;
  const top = ranked(partnersOf(rows.filter((r) => r.date >= now.from && r.date <= now.to)), "imports")[0];
  const def = readDef(sel.get);
  const low = data.lulls.filter((d) => isLow(d, def));
  const lowNow = low.filter((d) => d.id >= now.from && d.id <= now.to);
  const row = (tab: FigureId) => ({ tab, label: `${now[tab].label}, ${now.period}`, value: now[tab].value, delta: now[tab].delta });

  return (
    <div className="overview">
      <Row {...row("renewables")} name="Renewables"
        chart={<Spark unit=" %" values={months.map((m) => m.share)} times={months.map((m) => m.start)} from={from} to={to} color={() => VARS.renewables.color} />}
        note={<><strong>{countOver(inYear, "windSolar", 50)}</strong> months of {year} with wind + solar over 50 %</>} />
      <Row {...row("nuclear")} name="Nuclear exit" label="Net imports, year after vs year before" delta="16 Apr 2023 – 15 Apr 2024"
        chart={
          <div className="changes">
            {parts.map((p) => (
              <div key={p.id}>
                <span>{p.name}</span>
                <span className="track"><i style={{ background: p.color, width: `${(50 * Math.abs(p.v)) / reach}%`, left: p.v < 0 ? undefined : "50%", right: p.v < 0 ? "50%" : undefined }} /></span>
                <span>{signedLevel(p.v)}</span>
              </div>
            ))}
          </div>
        }
        note="Change by source, GWh/day" />
      <Row {...row("prices")} name="Prices"
        chart={<Spark unit=" €" values={a.months.map((m) => m.price)} times={a.months.map((m) => m.t)} from={from} to={to} color={() => INK.average} />}
        note={crisis ? <>Above the line <strong>{monthName(new Date(crisis.first.t))} – {monthName(new Date(crisis.last.t))}</strong></> : "No month averaged above the line"} />
      <Row {...row("trade")} name="Trade"
        chart={<Spark bars unit=" TWh" values={trade.map((m) => m.net ?? 0)} times={trade.map((m) => Date.UTC(m.year, m.month - 1, 1))} from={from} to={to}
          color={(v) => (v < 0 ? VARS.imports.color : VARS.exports.color)} />}
        note={<>Most imports from <strong>{top.name}</strong>, {twh(top.imports)} TWh</>} />
      <Row {...row("lulls")} name="Low-wind days"
        chart={<Spark bars unit=" days" values={YEARS.map((y) => low.filter((d) => d.year === y).length)} times={YEARS.map((y) => Date.UTC(y, 0, 1))}
          from={Date.UTC(year, 0, 1)} to={Date.UTC(year + 1, 0, 1)} color={() => INK.context} />}
        note={lowNow.length ? <>Average price on them <strong>{euro(d3.mean(lowNow, (d) => d.price)!)}/MWh</strong></> : "No low days"} />
    </div>
  );
}
