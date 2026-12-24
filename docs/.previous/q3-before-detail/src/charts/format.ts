// Numbers and dates as docs/shared-encoding.md writes them, with Q3's one decimal.
import { utcFormat } from "d3";
import { utc, type Window } from "../model/q3.ts";

export const level = (v: number | null) =>
  v === null ? "–" : (Math.abs(v) < 0.05 ? 0 : v).toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace("-", "−");

export const signed = (v: number | null) => (v !== null && v >= 0.05 ? `+${level(v)}` : level(v));

export const month = (ms: number) => utcFormat("%b %Y")(new Date(ms));

const day = (iso: string) => utcFormat("%-d %b %Y")(new Date(utc(iso)));
export const windowName = (w: Window) => `${day(w.first)} – ${day(w.last)}`;
