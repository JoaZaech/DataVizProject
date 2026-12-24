// What every chart shares. D3 computes (scales, ticks, paths), React renders.
import * as d3 from "d3";
import { useId, useLayoutEffect, useRef, useState, type ReactNode, type SVGProps } from "react";
import { tip } from "./tooltip";

export type Scale = d3.ScaleLinear<number, number>;
export type Domain = [number, number];
export interface Size { width: number; height: number }

export function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const read = () => setSize((s) => (s.width === el.clientWidth && s.height === el.clientHeight ? s : { width: el.clientWidth, height: el.clientHeight }));
    read();
    const seen = new ResizeObserver(read);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Fills its panel and hands the chart its size. */
export function Fill({ children, className = "" }: { children: (size: Size) => ReactNode; className?: string }) {
  const [ref, size] = useSize();
  return (
    <div ref={ref} className={`fill ${className}`}>
      {size.width > 0 && size.height > 0 && children(size)}
    </div>
  );
}

export function Svg({ width, height, label, children, ...rest }: Size & { label: string } & SVGProps<SVGSVGElement>) {
  return <svg width={width} height={height} role="group" aria-label={label} {...rest}>{children}</svg>;
}

/** A value scale with round ends, except next to zero: −1 must not open an empty half below the axis. */
export function linear(base: Domain, range: Domain, ticks = 5): Scale {
  const length = Math.abs(range[1] - range[0]);
  const n = Math.max(2, Math.min(ticks, Math.floor(length / 24)));
  const s = d3.scaleLinear(base, range).nice(Math.max(n, 5));
  const [lo, hi] = base, size = hi - lo, [nlo, nhi] = s.domain();
  return s.domain([lo < 0 && -lo < 0.04 * size ? lo : nlo, hi > 0 && hi < 0.04 * size ? hi : nhi]);
}

const plain = (v: number) => d3.format(",~r")(Number(v.toPrecision(12))).replace("-", "−");

interface AxisProps {
  scale: Scale; cross: Domain; ticks?: number; zero?: boolean; format?: (v: number) => string;
  /** Lets the reader stretch the axis: drag along it to zoom, double-click to reset. */
  onZoom?: (domain: Domain | null) => void;
  hide?: (v: number) => boolean;
}

export function YAxis({ scale, cross: [c0, c1], ticks = 5, zero, format = plain, onZoom, hide }: AxisProps) {
  const [r0, r1] = d3.extent(scale.range()) as Domain;
  const n = Math.max(2, Math.min(ticks, Math.floor((r1 - r0) / 24)));
  const [brush, setBrush] = useState<Domain | null>(null);
  return (
    <g className="axis">
      {scale.ticks(n).map((v) => (
        <g className="tick" key={v} transform={`translate(0,${scale(v)})`}>
          <line className={zero && v === 0 ? "zero" : "gridline"} x1={c0} x2={c1} />
          {!hide?.(v) && <text x={c0 - 10} dy=".35em" textAnchor="end">{format(v)}</text>}
        </g>
      ))}
      {onZoom && (
        <>
          <rect className="strip" x={c0 - 46} y={r0} width={44} height={r1 - r0} rx={4} tabIndex={0} role="slider" aria-label="Axis scale: drag to zoom, arrows, Home shows all"
            aria-valuenow={scale.domain()[1]}
            onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); const y = d3.pointer(e)[1]; setBrush([y, y]); }}
            onPointerMove={(e) => { if (brush) setBrush([brush[0], Math.max(r0, Math.min(r1, d3.pointer(e)[1]))]); else tip("Zoom", e); }}
            onPointerLeave={() => tip(null)}
            onPointerUp={() => { if (brush && Math.abs(brush[1] - brush[0]) > 8) onZoom(d3.extent(brush.map(scale.invert)) as Domain); setBrush(null); }}
            onDoubleClick={() => onZoom(null)}
            onKeyDown={(e) => {
              const k = ({ ArrowUp: 0.8, ArrowDown: 1.25 } as Record<string, number>)[e.key];
              const [lo, hi] = scale.domain(), mid = (lo + hi) / 2;
              if (k) onZoom([mid - (mid - lo) * k, mid + (hi - mid) * k]);
              else if (e.key === "Home") onZoom(null);
              else return;
              e.preventDefault();
            }} />
          {brush && <rect className="brush" x={c0} width={c1 - c0} y={Math.min(...brush)} height={Math.abs(brush[1] - brush[0])} />}
        </>
      )}
    </g>
  );
}

const calendar = (d: Date) => d3.utcFormat(d.getUTCDate() > 1 ? "%-d %b" : d.getUTCMonth() ? "%b" : "%Y")(d);

/** Time along the bottom. Whole years are named in the middle of their year. */
export function TimeAxis({ domain, range: [a, b], cross: [c0, c1], ticks, format }: {
  domain: Domain; range: Domain; cross: Domain; ticks?: number; format?: (d: Date) => string;
}) {
  const scale = d3.scaleUtc(domain, [a, b]);
  const n = Math.max(2, Math.min(ticks ?? 5, Math.floor(Math.abs(b - a) / 56)));
  const values = scale.ticks(format ? (ticks ?? 5) : n);
  const years = !format && values.every((v) => calendar(v).length === 4);
  const text = (v: Date, i: number) => {
    if (format) return format(v);
    const first = !years && i === 0 && calendar(v).length !== 4 && !(values.length > 1 && calendar(values[1]).length === 4);
    return first ? `${calendar(v)} ${d3.utcFormat("%Y")(v)}` : calendar(v);
  };
  return (
    <g className="axis">
      {values.map((v, i) => {
        const at = scale(v), middle = years ? scale(d3.utcMonth.offset(v, 6)) - at : 0;
        return (
          <g className="tick" key={+v} transform={`translate(${at},0)`}>
            <line className="gridline" y1={c0} y2={c1} />
            {at + middle <= Math.max(a, b) && <text y={c1 + 18} x={middle} textAnchor="middle">{text(v, i)}</text>}
          </g>
        );
      })}
    </g>
  );
}

/** Marks cut off at the plot's edges, so a stretched axis never pushes them over the labels. */
export function Clip({ x0, x1, y0, y1, children }: { x0: number; x1: number; y0: number; y1: number; children: ReactNode }) {
  const id = useId();
  return (
    <>
      <clipPath id={id}><rect x={x0} y={y0} width={Math.max(0, x1 - x0)} height={Math.max(0, y1 - y0)} /></clipPath>
      <g clipPath={`url(#${id})`}>{children}</g>
    </>
  );
}

/** A threshold the reader drags, drawn in the chart it cuts. */
export function Limit({ scale, value, min, max, step, format, x0, x1, onChange, handle }: {
  scale: Scale; value: number; min: number; max: number; step: number; format: (v: number) => string;
  x0: number; x1: number; onChange: (v: number) => void; handle?: boolean;
}) {
  const at = scale(value);
  const put = (v: number) => {
    const next = Math.max(min, Math.min(max, min + Math.round((v - min) / step) * step));
    if (next !== value) onChange(next);
  };
  return (
    <g className={`limit ${handle ? "handled" : ""}`} tabIndex={0} role="slider" aria-label="Limit" aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={format(value)}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) { e.stopPropagation(); put(scale.invert(e.clientY - e.currentTarget.ownerSVGElement!.getBoundingClientRect().top)); } }}
      onKeyDown={(e) => {
        const k = ({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
        if (k) { e.preventDefault(); put(value + k * step); }
      }}>
      <line className="hit" x1={x0} x2={x1} y1={at} y2={at} />
      <line className="mark" x1={x0} x2={x1} y1={at} y2={at} />
      {handle ? (
        <>
          <rect x={0} y={at - 12} width={x0} height={24} rx={12} />
          <text x={x0 / 2} y={at + 4} textAnchor="middle">↕ {format(value)}</text>
        </>
      ) : <text x={x1} y={at - 7} textAnchor="end">{format(value)} ↕</text>}
    </g>
  );
}

let canvas: CanvasRenderingContext2D | null = null;
/** Width of a label before it is drawn. */
export function textWidth(text: string, size = 13, weight = 400) {
  canvas ??= document.createElement("canvas").getContext("2d")!;
  canvas.font = `${weight} ${size}px "IBM Plex Sans"`;
  return canvas.measureText(text).width;
}
