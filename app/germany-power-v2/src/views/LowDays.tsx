// Low-wind, low-sun days: the reader defines a low day, sees what made up the gap, and drills from a month to its days.
import * as d3 from "d3";
import { useContext, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Fill, Svg, TimeAxis, YAxis, linear, type Domain, type Size } from "../components/chart";
import { Segmented, PageBar } from "../components/controls";
import { Grid } from "../components/Grid";
import { tip } from "../components/tooltip";
import { INK, VARS } from "../colors";
import type { Data } from "../data";
import {
  LINKS, START, changes, correlations, dayText, deviations, gap, histogram, isLow, lowMonths, monthAround,
  monthText, percentText, shareUnder, signedText, typical, usual, wholeText, type Day, type Def, type Gap, type Levels, type Link, type Month, type Source,
} from "../metrics/q5";
import { Linked } from "../pins";
import { yearsIn } from "../metrics/period";
import { setParams, useSelection } from "../selection";

interface Group { id: string; label: string; color: string; sources: Source[]; dark?: boolean }
const GROUPS: Group[] = [
  { id: "wind", ...VARS.wind, sources: ["wind"] },
  { id: "solar", ...VARS.solar, sources: ["solar"] },
  { id: "other", label: "Other", color: "#B5ABA3", sources: ["otherRenewable", "nuclear", "otherConventional"] },
  { id: "coal", ...VARS.coal, sources: ["coal"], dark: true },
  { id: "gas", ...VARS.gas, sources: ["gas"] },
  { id: "imports", ...VARS.netImports, sources: ["imports"] },
];
const grouped = (of: Record<Source, number | null>, { sources }: Group) =>
  sources.some((s) => of[s] === null) ? null : sources.reduce((sum, s) => sum + of[s]!, 0);
/** A low day is coloured by its price, from amber to dark red. */
const priceColor = d3.scaleLinear<string>([50, 150, 400], ["#F0A830", "#CC4B1C", "#6E0F2E"]).interpolate(d3.interpolateLab).clamp(true);
const PLAIN = "#c9c3bd";
const Swatch = ({ color }: { color: string }) => <i className="swatch" style={{ background: color }} />;

/** The definition from the URL; anything unreadable falls back to the start values. */
export function readDef(get: (key: string) => string | null): Def {
  const mode = get("mode");
  const num = (key: "wind" | "sun") => { const v = get(key); return v === null || !Number.isFinite(Number(v)) ? START[key] : Number(v); };
  return { mode: mode === "wind" || mode === "sun" ? mode : "both", wind: num("wind"), sun: num("sun") };
}

/** A slider with a picture of all days on it: the coloured part is what the threshold counts. */
function Threshold({ days, of, label, value, onChange }: { days: Day[]; of: "wind" | "sun"; label: string; value: number; onChange: (v: number) => void }) {
  const counts = useMemo(() => histogram(days, of), [days, of]);
  const season = useMemo(() => typical(days, of), [days, of]);
  const tall = Math.max(...counts), max = counts.length;
  const under = `${Math.round(shareUnder(days, of, value))} % of days`;
  const W = 270, END = 8, HALF = 37;
  const marks = [{ name: "summer", v: season.summer }, { name: "winter", v: season.winter }]
    .map((m) => ({ ...m, x: END + ((W - 2 * END) * m.v) / max, text: `${m.name} ${Math.round(m.v)} %` })).sort((a, b) => a.x - b.x);
  const push = Math.max(0, 2 * HALF - (marks[1].x - marks[0].x)) / 2;
  const first = Math.max(HALF, marks[0].x - push), at = [first, Math.min(W - HALF, Math.max(first + 2 * HALF, marks[1].x + push))];
  return (
    <div className={`threshold ${of}`}>
      <p><strong>{label} ≤ {value} %</strong><span>{under}</span></p>
      <svg className="hist" viewBox={`0 0 ${max} 100`} preserveAspectRatio="none" aria-hidden="true">
        {counts.map((n, i) => <rect key={i} x={i} width={0.8} y={100 - (100 * n) / tall} height={(100 * n) / tall} className={i < value ? "in" : ""} />)}
      </svg>
      <input type="range" min={0} max={max} step={1} value={value} aria-label={`${label} threshold, % of demand`} aria-valuetext={`${value} %, ${under}`}
        onChange={(e) => onChange(Number(e.target.value))} />
      <svg width={W} height={20} role="img" aria-label={`A typical day: ${marks.map((m) => m.text).join(", ")}`}>
        {marks.map((m, i) => (
          <g key={m.name}>
            <line x1={m.x} x2={m.x} y1={0} y2={6} stroke="var(--muted-foreground)" strokeWidth={1.5} />
            <text x={at[i]} y={18} textAnchor="middle">{m.text}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

interface Column { year: string; label: string; gap: Gap }

/** What changed on the low days against the days around them, one bar per year. A bar chooses that year. */
function GapBars({ columns, year }: { columns: Column[]; year: string }) {
  const [over, setOver] = useState<string | null>(null);
  const rows = columns.map((c) => {
    const parts = GROUPS.map((g) => ({ ...g, v: c.gap.compared ? grouped(c.gap.by, g)! : 0 }));
    let less = 0, more = 0;
    const bars = [...parts].reverse().map((p) => ({ ...p, from: p.v < 0 ? (less += p.v) : (more += p.v) - p.v }));
    return { ...c, parts, bars, less, more };
  });
  const x = d3.scaleLinear([Math.min(0, d3.min(rows, (r) => r.less)!), Math.max(1, d3.max(rows, (r) => r.more)!)], [0, 100]);
  const zero = x(0);
  const rest = columns[0].gap.days - columns[0].gap.compared;
  const shown = rows.find((r) => r.year === (over ?? year)) ?? rows[0];
  const source = (ids: string[]) => ids.map((id) => shown.parts.find((p) => p.id === id)!).map((p): [string, string, string?] => [p.label, signedText(p.v), p.color]);
  const list = (title: string, items: [string, string, string?][]) => (
    <dl>
      <dt className="title">{title}</dt>
      {items.map(([name, value, color]) => [<dt key={name}>{color && <Swatch color={color} />}{name}</dt>, <dd key={`${name}-v`}>{value}</dd>])}
    </dl>
  );
  return (
    <div className="scroll gapbars">
      <div className="legend">{[...GROUPS].reverse().map((g) => <span key={g.id}><Swatch color={g.color} />{g.label}</span>)}</div>
      <div className="bar-row headrow"><span /><span className="sides"><span style={{ right: `${100 - zero}%` }}>← less</span><span style={{ left: `${zero}%` }}>more →</span></span><span>€/MWh</span></div>
      {rows.map((r) => (
        <button type="button" key={r.label} className="bar-row" aria-pressed={r.year === year}
          aria-label={`${r.label}, ${r.gap.days} days: ${r.parts.map((p) => `${p.label} ${signedText(p.v)}`).join(", ")} GWh per day, price ${wholeText(r.gap.price)}`}
          onClick={() => setParams({ year: r.year === year ? null : r.year })}
          onPointerEnter={() => setOver(r.year)} onPointerLeave={() => setOver(null)} onFocus={() => setOver(r.year)} onBlur={() => setOver(null)}>
          <span className="name">{r.label}<small>{r.gap.days} days</small></span>
          <span className="track">
            {r.bars.map((p) => {
              const w = x(Math.abs(p.v)) - zero;
              return <i key={p.id} className={p.dark ? "dark" : ""} style={{ left: `${x(p.from)}%`, width: `${w}%`, background: p.color }}>{w > 9 ? Math.round(Math.abs(p.v)) : ""}</i>;
            })}
            <b style={{ left: `${zero}%` }} />
          </span>
          <span className="price">{r.gap.days ? wholeText(r.gap.price) : "–"}</span>
        </button>
      ))}
      <div className="detail" aria-live="polite">
        <p><strong>{shown.label}</strong> · {shown.gap.days} days</p>
        {shown.gap.compared ? (
          <>
            {list("Wind, solar, demand", [...source(["wind", "solar"]), ["Demand", signedText(shown.gap.load)]])}
            {list("Other sources", source(["imports", "gas", "coal", "other"]))}
            {list("Price, €/MWh", [["Average", wholeText(shown.gap.price)], ["Change", signedText(shown.gap.priceChange)]])}
          </>
        ) : <p>No data</p>}
      </div>
      {rest > 0 && <p className="muted">{rest} days not compared</p>}
    </div>
  );
}

const LINK_NAME: Record<Link, string> = { wind: "Wind", solar: "Solar", demand: "Demand", imports: "Net imports", gas: "Gas", coal: "Coal", price: "Price" };
const shade = d3.scaleLinear<string>([-1, 0, 1], ["#2F6690", "#F4F2EF", "#C4551C"]).interpolate(d3.interpolateLab);
const corr = (r: number) => (Math.round(r * 10) ? d3.format("+.1f")(r) : "0.0");

/** The lower half of a correlation matrix: every day, each compared with the days around it. */
function Matrix({ matrix }: { matrix: number[][] }) {
  const cols = LINKS.slice(0, -1), rows = LINKS.slice(1);
  return (
    <div className="links">
      <div className="matrix">
        {rows.map((row, i) => [
          <span key={row} className="name">{LINK_NAME[row]}</span>,
          ...cols.map((col, j) => (j > i ? <span key={`${row}-${col}`} /> : (
            <span key={`${row}-${col}`} className={`cell ${Math.abs(matrix[i + 1][j]) > 0.5 ? "deep" : ""}`} role="img"
              style={{ background: shade(matrix[i + 1][j]) }} aria-label={`${LINK_NAME[row]} and ${LINK_NAME[col]}: ${corr(matrix[i + 1][j])}`}>{corr(matrix[i + 1][j])}</span>
          ))),
        ])}
        <span />
        {cols.map((c) => <span key={c} className="col">{LINK_NAME[c]}</span>)}
      </div>
      <p className="ramp-key"><Swatch color={shade(-1)} />−1 <Swatch color={shade(0)} />0 <Swatch color={shade(1)} />+1</p>
    </div>
  );
}

type Sort = "first" | "days" | "peak";
const HEAD: { key: Sort; label: string }[] = [{ key: "first", label: "Month" }, { key: "days", label: "Low days" }, { key: "peak", label: "Peak €/MWh" }];

function Months({ months, sort, open }: { months: Month[]; sort: Sort; open: (id: string) => void }) {
  const list = d3.sort(months, (a, b) => (sort === "first" ? 0 : b[sort] - a[sort]) || a.first - b.first);
  if (!list.length) return <p className="muted">No low days</p>;
  return (
    <div className="scroll">
      <table className="months">
        <thead><tr>{HEAD.map((h) => (
          <th key={h.key} scope="col" aria-sort={h.key !== sort ? "none" : sort === "first" ? "ascending" : "descending"}>
            <button type="button" onClick={() => setParams({ sort: h.key === "first" ? null : h.key })}>{h.label}{h.key === sort ? (sort === "first" ? " ↑" : " ↓") : ""}</button>
          </th>
        ))}</tr></thead>
        <tbody>{list.map((m) => (
          <tr key={m.id} tabIndex={0} aria-label={`${monthText(m.first)}, open day by day`} onClick={() => open(m.id)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(m.id); } }}>
            <td>{monthText(m.first)}</td><td>{m.days}</td><td>{wholeText(m.peak)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

/** What supplied each day around the chosen one, as stacked areas with demand on top. */
function DaySupply({ width, height, days, def, selected, read, open }: Size & {
  days: Day[]; def: Def; selected: string; read: (d: Day) => void; open: (id: string) => void;
}) {
  const chosen = Math.max(0, days.findIndex((d) => d.id === selected));
  const [at, setAt] = useState(chosen);
  useEffect(() => setAt(chosen), [chosen]);
  const shownAt = Math.min(days.length - 1, at);
  const left = 48, right = width - 8, top = 16, bottom = height - 22;
  const value = (d: Day, g: Group) => Math.max(0, grouped(d.gwh, g) ?? 0);
  const groups = GROUPS.filter((g) => days.some((d) => value(d, g) > 0));
  const stack = d3.stack<Day, string>().keys(groups.map((g) => g.id)).value((d, id) => value(d, GROUPS.find((g) => g.id === id)!))(days);
  const half = 43_200_000;
  const domain: Domain = [days[0].time - half, days.at(-1)!.time + half];
  const x = d3.scaleUtc(domain, [left, right]);
  const max = d3.max(days, (d) => Math.max(d.load, d3.sum(groups, (g) => value(d, g))))!;
  const y = linear([0, max], [bottom, top], 6);
  const step = x(86_400_000) - x(0);
  const show = (i: number) => { const next = Math.max(0, Math.min(days.length - 1, i)); setAt(next); read(days[next]); };
  const nearest = (e: React.PointerEvent | React.MouseEvent) => {
    const px = d3.pointer(e, (e.currentTarget as SVGElement).ownerSVGElement)[0];
    return d3.leastIndex(days, (d) => Math.abs(x(d.time) - px))!;
  };
  return (
    <Svg width={width} height={height} label="Electricity supply day by day in GWh, stacked by source, with demand">
      <TimeAxis domain={domain} range={[left, right]} cross={[top, bottom]} ticks={8} />
      <YAxis scale={y} cross={[left, right]} ticks={6} zero />
      {stack.map((s) => (
        <path key={s.key} fill={GROUPS.find((g) => g.id === s.key)!.color}
          d={d3.area<d3.SeriesPoint<Day>>().curve(d3.curveMonotoneX).x((p) => x(p.data.time)).y0((p) => y(p[0])).y1((p) => y(p[1]))(s) ?? ""} />
      ))}
      <path fill="none" stroke={INK.average} strokeWidth={2.5} d={d3.line<Day>().curve(d3.curveMonotoneX).x((d) => x(d.time)).y((d) => y(d.load))(days) ?? ""} />
      {days.filter((d) => isLow(d, def)).map((d) => <rect key={d.id} x={x(d.time - half) + 1} width={Math.max(1, step - 2)} y={top - 10} height={6} fill={priceColor(d.price)} />)}
      <line stroke="var(--strong)" pointerEvents="none" x1={x(days[shownAt].time)} x2={x(days[shownAt].time)} y1={top - 4} y2={bottom} />
      <rect className="hit pointer" x={left} y={top - 12} width={Math.max(0, right - left)} height={Math.max(0, bottom - top + 12)}
        tabIndex={0} role="slider" aria-label="Day: arrows move, Enter opens it" aria-valuemin={0} aria-valuemax={days.length - 1} aria-valuenow={shownAt} aria-valuetext={dayText(days[shownAt].time)}
        onPointerMove={(e) => show(nearest(e))} onPointerLeave={() => show(chosen)} onClick={(e) => open(days[nearest(e)].id)}
        onKeyDown={(e) => {
          const k = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key];
          if (k) { e.preventDefault(); show(shownAt + k); }
          else if (e.key === "Enter") { e.preventDefault(); open(days[shownAt].id); }
        }} />
    </Svg>
  );
}

function DayCard({ d, base, def }: { d: Day; base: Levels | null; def: Def }) {
  const row = (label: string, a: number | null, b: number | null | undefined, color?: string, cls = "") => (
    <tr key={label} className={cls}><th scope="row">{color && <Swatch color={color} />}{label}</th><td>{wholeText(a)}</td>
      <td>{a === null || b === null || b === undefined ? "–" : signedText(a - b)}</td></tr>
  );
  const month = d.id.slice(0, 7);
  return (
    <div className="scroll figures">
      <p className="daytitle"><strong>{dayText(d.time)}</strong> <span className="muted">{isLow(d, def) ? "Low day" : "Not a low day"}</span></p>
      <p>Wind {percentText(d.wind)} % · solar {percentText(d.sun)} %<br />Price <strong>{wholeText(d.price)} €/MWh</strong></p>
      <table>
        <thead><tr><th>GWh</th><th scope="col">Value</th><th scope="col">Change</th></tr></thead>
        <tbody>
          {[...GROUPS].reverse().map((g) => row(g.label, grouped(d.gwh, g), base && grouped(base.gwh, g), g.color))}
          {row("Demand", d.load, base?.load, undefined, "sum")}
        </tbody>
      </table>
      {/* drill-across: the same day's month on the price tab */}
      <Button variant="outline" size="sm" className="mt-2" onClick={() => setParams({ tab: "prices", month, day: null }, { push: true })}>Prices in {monthText(d.time)} →</Button>
    </div>
  );
}

export function LowDays({ data: days }: { data: Data["lulls"] }) {
  const sel = useSelection();
  const def = readDef(sel.get);
  const { mode, wind, sun } = def;
  const year = sel.year ? String(sel.year) : "";
  const links = sel.get("view") === "links";
  const sort = (sel.get("sort") ?? "first") as Sort;
  const asked = sel.get("day");
  const selected = days.some((d) => d.id === asked) ? asked! : null;
  const open = (id: string) => setParams({ day: id });

  const dev = useMemo(() => deviations(days), [days]);
  const { base, moved } = useMemo(() => {
    const rule: Def = { mode, wind, sun }, base = usual(days, rule);
    return { base, moved: changes(days, rule, base) };
  }, [days, mode, wind, sun]);
  const low = days.filter((d) => isLow(d, def));
  const narrow = useContext(Linked)?.narrow;
  const only = narrow ? yearsIn(narrow) : null;
  const years = [...new Set(days.map((d) => d.year))].filter((y) => !only || only.includes(y));
  const shown = selected ? monthAround(days, selected) : null;
  const [read, setRead] = useState<Day | null>(null);
  useEffect(() => setRead(null), [selected]);
  const card = read ?? days.find((d) => d.id === selected);

  const set = (patch: Partial<Def>) => {
    const next = { ...def, ...patch };
    setParams({ mode: next.mode === START.mode ? null : next.mode, wind: next.wind === START.wind ? null : next.wind, sun: next.sun === START.sun ? null : next.sun });
  };

  const main = selected && shown
    ? { title: "Daily supply", unit: "GWh/day", body: <Fill>{(s) => <DaySupply {...s} days={shown} def={def} selected={selected} read={setRead} open={open} />}</Fill> }
    : {
      title: links ? "What moves together" : "Supply change on low days", unit: links ? "all days" : "GWh/day",
      body: links ? <Matrix matrix={correlations(dev, sel.year ?? undefined)} />
        : <GapBars year={year} columns={[...(only ? [] : [{ year: "", label: "All years", gap: gap(low, moved) }]), ...years.map((y) => ({ year: String(y), label: String(y), gap: gap(low, moved, y) }))]} />,
    };

  return (
    <>
      <PageBar aside={<>
        {mode !== "sun" && <Threshold days={days} of="wind" label="Wind" value={wind} onChange={(v) => set({ wind: v })} />}
        {mode !== "wind" && <Threshold days={days} of="sun" label="Solar" value={sun} onChange={(v) => set({ sun: v })} />}
      </>}>
          {!selected && <Segmented label="Show" value={links ? "links" : "gap"} onChange={(v) => setParams({ view: v === "links" ? v : null })}
            options={[{ value: "gap", label: "Supply change" }, { value: "links", label: "Correlation" }]} />}
          {selected && <Button variant="outline" size="sm" onClick={() => setParams({ day: null })}>← All low days</Button>}
          <Segmented label="Low" value={mode} onChange={(v) => set({ mode: v })}
            options={[{ value: "both", label: "Both" }, { value: "wind", label: "Wind" }, { value: "sun", label: "Solar" }]} />
          <span className="muted">{low.length} of {days.length.toLocaleString("en")} days</span>
      </PageBar>
      <Grid tab="lulls" panels={[
        { id: "main", ...main },
        selected && card
          ? { id: "side", title: "Day", body: <DayCard d={card} base={base[days.indexOf(card)]} def={def} /> }
          : { id: "side", title: "Months", unit: year, body: <Months months={lowMonths(low).filter((m) => (year ? String(m.year) === year : !only || only.includes(m.year)))} sort={sort} open={open} /> },
        {
          id: "cal", title: "Calendar",
          tools: <span className="ramp">Price 50<i style={{ background: `linear-gradient(90deg, ${[50, 100, 150, 250, 400].map((v) => `${priceColor(v)} ${(100 * (v - 50)) / 350}%`).join(", ")})` }} />400+ €/MWh</span>,
          body: <Fill>{(s) => <Calendar {...s} days={only ? days.filter((d) => only.includes(d.year)) : days} def={def} year={year} selected={selected} open={open} />}</Fill>,
        },
      ]} />
    </>
  );
}

/** Every day of the file, a row per year. The pointer takes the day under it; arrows walk, Enter opens. */
function Calendar({ width, height, days, def, year, selected, open }: Size & { days: Day[]; def: Def; year: string; selected: string | null; open: (id: string) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const years = [...new Set(days.map((d) => d.year))];
  const left = 40, right = width - 4, top = 16, bottom = height;
  const y = d3.scaleBand(years.map(String), [top, bottom]).paddingInner(0.25);
  const x = d3.scaleLinear([0, 366], [left, right]);
  const doy = (d: Day) => (d.time - Date.UTC(d.year, 0, 1)) / 86_400_000;
  const w = Math.max(1, (right - left) / 366 - 0.4);
  const at = (e: React.PointerEvent | React.MouseEvent) => {
    const [px, py] = d3.pointer(e, (e.currentTarget as SVGElement).ownerSVGElement);
    const row = years.find((v) => py >= y(String(v))! && py <= y(String(v))! + y.step());
    const i = days.findIndex((d) => d.year === row && doy(d) === Math.floor(x.invert(px)));
    return i < 0 ? null : i;
  };
  const tell = (i: number | null, e: { clientX: number; clientY: number }) => {
    setHover(i);
    if (i === null) return tip(null);
    const d = days[i];
    tip([[dayText(d.time), ""], ["Wind", `${percentText(d.wind)} % of demand`], ["Solar", `${percentText(d.sun)} % of demand`], ["Price", `${wholeText(d.price)} €/MWh`]], e);
  };
  const mark = (d: Day, grow: number) => ({ x: x(doy(d)) - grow, width: w + 2 * grow, y: y(String(d.year))! - grow, height: y.bandwidth() + 2 * grow });
  const chosen = days.find((d) => d.id === selected);
  return (
    <Svg width={width} height={height} label="Calendar of all days, the low ones coloured by price">
      {d3.range(12).map((m) => <text key={m} className="muted" y={10} x={x((Date.UTC(2023, m, 1) - Date.UTC(2023, 0, 1)) / 86_400_000)}>{d3.utcFormat("%b")(new Date(Date.UTC(2023, m, 1)))}</text>)}
      {years.map((v) => <text key={v} className="muted" y={y(String(v))! + y.bandwidth() / 2 + 4} fontWeight={String(v) === year ? 600 : 400}>{v}</text>)}
      {days.map((d) => {
        const low = isLow(d, def);
        return <rect key={d.id} {...mark(d, 0)} fill={low ? priceColor(d.price) : PLAIN} opacity={year && String(d.year) !== year ? 0.3 : low ? 1 : 0.45} />;
      })}
      {chosen && <rect {...mark(chosen, 1.5)} fill="none" stroke="var(--strong)" strokeWidth={1.5} />}
      {hover !== null && <rect {...mark(days[hover], 1)} fill="none" stroke="var(--strong)" strokeWidth={2} />}
      <rect className="hit pointer" x={left} y={top} width={Math.max(0, right - left)} height={Math.max(0, bottom - top)} tabIndex={0} role="slider"
        aria-label="Day: arrows move, Enter opens it" aria-valuemin={0} aria-valuemax={days.length - 1} aria-valuenow={hover ?? 0} aria-valuetext={dayText(days[hover ?? 0].time)}
        onPointerMove={(e) => tell(at(e), e)} onPointerLeave={(e) => tell(null, e)} onClick={(e) => { const i = at(e); if (i !== null) open(days[i].id); }}
        onKeyDown={(e) => {
          const k = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key];
          const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
          if (k) {
            e.preventDefault();
            const i = Math.max(0, Math.min(days.length - 1, (hover ?? 0) + k));
            tell(i, { clientX: box.left + x(doy(days[i])), clientY: box.top + y(String(days[i].year))! });
          } else if (e.key === "Enter" && hover !== null) open(days[hover].id);
        }} />
    </Svg>
  );
}
