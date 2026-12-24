// Run: node --test q3-nuclear/src/model/q3.test.ts  (from prototypes/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scaleLinear } from "d3";
import { parseRows } from "../parse.ts";
import { bands } from "../charts/layout.ts";
import { SOURCES, WINDOWS, buildDays, changes, inWindow, levelDomain, means, monthly, utc, windowMeans, windowsOfMonth, zeroDomain, type SourceId } from "./q3.ts";

const rows = parseRows(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const days = buildDays(rows);
const months = monthly(days);
const m = windowMeans(days);
const one = (v: number | null) => Math.round(v! * 10) / 10 || 0;
const month = (key: string) => months.find((d) => d.month === key)!;

test("the file: rows, months, the one day without a flow value", () => {
  assert.equal(rows.length, 1826);
  assert.equal(months.length, 60);
  assert.deepEqual(rows.filter((r) => r.netExport === null).map((r) => r.date), ["2023-06-17"]);
});

test("windows are 365 and 366 days and share no day", () => {
  assert.deepEqual(WINDOWS.map((w) => inWindow(days, w).length), [365, 366]);
});

test("before, after and change match docs/encoding/q3.md, nuclear first, candidates by rise", () => {
  assert.deepEqual(changes(days).map((c) => [c.id, one(c.before), one(c.after), one(c.change)]), [
    ["nuclear", 81, 0, -81],
    ["netImports", -59.6, 51.4, 111],
    ["renewables", 653.9, 739.6, 85.7],
    ["gas", 116.3, 149.6, 33.3],
    ["coal", 441.5, 284.8, -156.7],
  ]);
});

test("the printed before and after give the printed change", () => {
  for (const c of changes(days)) assert.equal(one(one(c.after) - one(c.before)), one(c.change), c.id);
});

test("a day without a value is left out of the mean; no day at all is null", () => {
  const june = days.filter((d) => d.date.startsWith("2023-06"));
  const seen = june.filter((d) => d.values.netImports !== null);
  assert.equal(seen.length, 29);
  assert.equal(means(june).netImports, seen.reduce((a, d) => a + d.values.netImports!, 0) / 29);
  assert.equal(means([]).coal, null);
  assert.equal(changes([]).every((c) => c.change === null), true);
});

test("monthly course: the range of every source, and each month sits mid-month", () => {
  const range = (id: SourceId) => [one(Math.min(...months.map((d) => d.values[id]!))), one(Math.max(...months.map((d) => d.values[id]!)))];
  assert.deepEqual(SOURCES.map(range), [[0, 191.1], [161.2, 543.8], [519.4, 981], [67.8, 275.1], [-214.1, 176.2]]);
  assert.equal(month("2021-01").mid, Date.UTC(2021, 0, 16, 12));
  assert.equal(month("2023-05").values.nuclear, 0); // the line reaches zero in May, not April
  assert.ok(month("2023-04").values.nuclear! > 0);
});

test("net imports: below zero April to October 2022, above zero the same months of 2023", () => {
  const seven = (y: number) => months.filter((d) => d.month >= `${y}-04` && d.month <= `${y}-10`).map((d) => d.values.netImports!);
  assert.equal(seven(2022).length, 7);
  assert.ok(seven(2022).every((v) => v < 0));
  assert.ok(seven(2023).every((v) => v > 0));
});

test("which windows a month lies in", () => {
  const ids = (key: string) => windowsOfMonth(month(key)).map((w) => w.id);
  assert.deepEqual(ids("2022-03"), []);
  assert.deepEqual(ids("2022-04"), ["before"]);
  assert.deepEqual(ids("2023-04"), ["before", "after"]);
  assert.deepEqual(ids("2024-04"), ["after"]);
  assert.deepEqual(ids("2024-05"), []);
  assert.equal(utc("2023-04-15"), Date.UTC(2023, 3, 15));
});

test("level domains include zero, round outward to 100", () => {
  assert.deepEqual(SOURCES.map((id) => levelDomain(id, months, m)), [[0, 200], [0, 600], [0, 1000], [0, 300], [-300, 200]]);
  assert.deepEqual(zeroDomain(changes(days).map((c) => c.change)), [-200, 150]);
  assert.deepEqual(zeroDomain([], 100), [0, 100]);
});

test("the kit's nice(5) leaves every model domain as it is, so row heights match the axes", () => {
  for (let lo = -3000; lo <= 0; lo += 70) for (let hi = 0; hi <= 3000; hi += 90) {
    const d = zeroDomain([lo, hi], 100);
    assert.deepEqual(scaleLinear().domain(d).nice(5).domain(), d, `${lo} ${hi}`);
    assert.ok(d[0] <= lo && d[1] >= hi);
  }
});

test("row bands: the same pixels per GWh/day in every row", () => {
  const spans = SOURCES.map((id) => { const [a, b] = levelDomain(id, months, m); return b - a; });
  const { rows: r, perUnit } = bands(spans, 700);
  r.forEach((band, i) => assert.ok(Math.abs((band.bottom - band.top) / spans[i] - perUnit) < 1e-12));
  assert.ok(Math.abs(r[r.length - 1].bottom - (700 - 46)) < 1e-9);
});
