// Q4's model: daily rows in, the figures the page draws out. Pure: no DOM, no pixels, no colour.
// Flows are MWh per day in the file (export >= 0, import <= 0); everything returned here is TWh.
import * as d3 from "d3";

export interface Flow { name: string; exp: number | null; imp: number | null }
export interface Row { date: string; net: number | null; flows: Flow[] }
export interface Month { id: string; year: number; month: number; net: number | null; imports: number; exports: number }
export interface YearNet { year: number; net: number | null }
export interface Partner { name: string; imports: number; exports: number; net: number }
export type Measure = "imports" | "exports" | "net";

const TWH = 1e6; // MWh
const num = (v: string | undefined) => (v === undefined || v === "" ? null : Number(v));

/** The neighbours are whatever the file has `flow_<name> (export)` columns for. */
export function parseRows(text: string): Row[] {
  const table = d3.csvParse(text);
  const names = table.columns.flatMap((c) => /^flow_(.+) \(export\)$/.exec(c)?.[1] ?? []);
  return table.map((r) => ({
    date: r.date!,
    net: num(r["flow_Net export"]),
    flows: names.map((name) => ({ name, exp: num(r[`flow_${name} (export)`]), imp: num(r[`flow_${name} (import)`]) })),
  }));
}

const sum = (values: (number | null)[]) => d3.sum(values, (v) => v ?? 0) / TWH;
const netOf = (rows: Row[]) => (rows.some((r) => r.net !== null) ? sum(rows.map((r) => r.net)) : null);
/** A day with a flow value missing: left out of the month's gross sums, so imports, exports and net agree. */
const complete = (r: Row) => r.net !== null && r.flows.every((f) => f.exp !== null && f.imp !== null);

export function monthly(rows: Row[]): Month[] {
  return d3.sort(d3.groups(rows, (r) => r.date.slice(0, 7)), (g) => g[0]).map(([id, days]) => {
    const flows = days.filter(complete).flatMap((r) => r.flows);
    return {
      id, year: Number(id.slice(0, 4)), month: Number(id.slice(5, 7)),
      net: netOf(days),
      imports: -sum(flows.map((f) => f.imp)) || 0,
      exports: sum(flows.map((f) => f.exp)),
    };
  });
}

/** `net_balance_period` by calendar year, from the provided net export (data card D4). */
export function yearly(rows: Row[]): YearNet[] {
  return d3.sort(d3.groups(rows, (r) => r.date.slice(0, 4)), (g) => g[0]).map(([year, days]) => ({ year: Number(year), net: netOf(days) }));
}

/** One neighbour, one year. Only the null values themselves are left out (data card D5). */
export const partners = (rows: Row[], year: number): Partner[] => partnersOf(rows.filter((r) => r.date.startsWith(`${year}-`)));

/** One neighbour, all the given days. */
export function partnersOf(days: Row[]): Partner[] {
  const flows = days.flatMap((r) => r.flows);
  return d3.groups(flows, (f) => f.name).map(([name, own]) => {
    const exports = sum(own.map((f) => f.exp));
    const imports = -sum(own.map((f) => f.imp)) || 0;
    return { name, imports, exports, net: exports - imports };
  });
}

/** Imports and exports largest first; net from the largest net import to the largest net export. Ties by name. */
export function ranked(list: Partner[], by: Measure): Partner[] {
  const way = by === "net" ? 1 : -1;
  return [...list].sort((a, b) => way * (a[by] - b[by]) || a.name.localeCompare(b.name));
}

/** The ranges of the three lists over every year, so a bar compares across a year change. Both include zero. */
export function listExtents(rows: Row[]): { gross: [number, number]; net: [number, number] } {
  return extentsOf(yearly(rows).flatMap((y) => partners(rows, y.year)));
}

export function extentsOf(all: Partner[]): { gross: [number, number]; net: [number, number] } {
  return {
    gross: [0, d3.max(all, (p) => Math.max(p.imports, p.exports)) ?? 0],
    net: [Math.min(0, d3.min(all, (p) => p.net) ?? 0), Math.max(0, d3.max(all, (p) => p.net) ?? 0)],
  };
}

/** A value axis that always shows zero. */
export const withZero = (values: (number | null)[]): [number, number] => {
  const known = values.filter((v): v is number => v !== null);
  return [Math.min(0, d3.min(known) ?? 0), Math.max(0, d3.max(known) ?? 0)];
};
