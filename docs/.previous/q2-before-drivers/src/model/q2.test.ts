// Pins the figures of docs/encoding/q2.md on the real file. Run: node --test q2-prices/src/model/q2.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyse, beforeWindow, genDomain, monthKey, monthly, parseRows, priceDomain, recovery, spanMeans, thenWindow, type Month, type Row } from "./q2.ts";

const rows = parseRows(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const a = analyse(rows);
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
const r = Math.round;

test("counts", () => {
  assert.equal(rows.length, 1826);
  assert.equal(a.months.length, 60);
  assert.ok(a.months.every((m) => m.full));
  assert.equal(day(rows[0].t), "2021-01-01");
  assert.equal(day(rows.at(-1)!.t), "2025-12-31");
});

test("area, median and daily range", () => {
  assert.deepEqual([r(a.low), r(a.median), r(a.high)], [47, 93, 225]);
  assert.deepEqual([r(Math.min(...rows.map((x) => x.price))), r(Math.max(...rows.map((x) => x.price)))], [-54, 699]);
});

test("peak", () => {
  assert.equal(day(a.peak.t), "2022-08-26");
  assert.equal(r(a.peak.value), 699);
  assert.equal(monthKey(a.peakMonth.t), "2022-08");
  assert.equal(r(a.peakMonth.value), 465);
});

test("back to normal", () => {
  assert.equal(a.back!.month.key, "2023-01");
  assert.equal(r(a.back!.month.price), 118);
  assert.equal(a.back!.after, 5);
});

test("windows: matched months and their means", () => {
  const w = a.windows!;
  assert.deepEqual([w.before.first, w.before.last, w.then.first, w.then.last], ["2021-01", "2021-08", "2022-01", "2022-08"]);
  assert.deepEqual([r(w.before.coal), r(w.then.coal), r(w.before.gas), r(w.then.gas)], [366, 443, 168, 136]);
});

test("monthly ranges", () => {
  const range = (f: "coal" | "gas") => [r(Math.min(...a.months.map((m) => m[f]))), r(Math.max(...a.months.map((m) => m[f])))];
  assert.deepEqual(range("coal"), [161, 544]);
  assert.deepEqual(range("gas"), [68, 275]);
});

test("domains follow what is shown", () => {
  assert.deepEqual(priceDomain(a, { day: true, month: true }).map(r), [-54, 699]);
  assert.deepEqual(priceDomain(a, { day: false, month: true }).map(r), [0, 465]);
  assert.deepEqual(genDomain(a, ["coal", "gas"], { month: true, window: true }).map(r), [0, 544]);
  assert.deepEqual(genDomain(a, ["gas"], { month: true, window: true }).map(r), [0, 275]);
  assert.deepEqual(genDomain(a, ["coal"], { month: false, window: true }).map(r), [0, 443]);
});

// Does the finding hold under other definitions? (quoted in decisions.md)
const quantile = (p: number) => rows.map((x) => x.price).sort((u, v) => u - v)[Math.round(p * (rows.length - 1))];

test("recovery month under other areas and run lengths", () => {
  const month = (lo: number, hi: number, length = 3) => recovery(a.months, quantile(lo), quantile(hi), a.peakKey, length)!.key;
  assert.deepEqual([month(0.05, 0.95), month(0.1, 0.9, 2), month(0.2, 0.8), month(0.25, 0.75), month(0.1, 0.9, 6)],
    ["2022-10", "2022-10", "2023-01", "2023-01", "2023-01"]);
});

test("coal up and gas down under other before windows", () => {
  const at = (p: number) => {
    const before = beforeWindow(a.months, quantile(p), a.peakKey)!, then = thenWindow(before, a.months, a.peakKey)!;
    const b = spanMeans(rows, before), t = spanMeans(rows, then);
    return [before[before.length - 1].key, r(b.coal), r(t.coal), r(b.gas), r(t.gas)];
  };
  assert.deepEqual(at(0.4), at(0.6));
  assert.deepEqual(at(0.25), ["2021-05", 373, 446, 195, 157]);
  assert.deepEqual(at(0.75), ["2021-09", 382, 449, 163, 129]);
});

// Edge cases, on hand-made months.
const months = (prices: number[], year = 2030): Month[] =>
  monthly(prices.flatMap((price, i): Row[] => {
    const start = Date.UTC(year, i, 1), end = Date.UTC(year, i + 1, 1);
    return Array.from({ length: (end - start) / 864e5 }, (_, d) => ({ t: start + d * 864e5, price, coal: 1, gas: 1 }));
  }));

test("a two-month stay inside is not a recovery", () => {
  assert.equal(recovery(months([500, 50, 50, 500, 50, 50, 50]), 40, 60, "2030-01")!.key, "2030-05");
  assert.equal(recovery(months([500, 50, 50]), 40, 60, "2030-01"), null);
});

test("the before window skips a short run and stops at twelve months", () => {
  assert.deepEqual(beforeWindow(months([10, 10, 10, 99, 10, 10, 99, 500]), 20, "2030-08")!.map((m) => m.key), ["2030-01", "2030-02", "2030-03"]);
  assert.equal(beforeWindow(months([10, 10, 99, 500]), 20, "2030-04"), null);
  assert.equal(beforeWindow(months(Array(20).fill(10).concat(500)), 20, "2031-09")!.length, 12);
});

test("no then window when the moved months overlap or are missing", () => {
  const m = months([10, 10, 10, 99, 500]);
  assert.equal(thenWindow(beforeWindow(m, 20, "2030-05")!, m, "2030-05"), null);
});

test("a price gap is skipped, not read as zero", () => {
  const [x] = parseRows("date,price_Germany/Luxembourg,gen_Lignite,gen_Hard coal,gen_Fossil gas\n2030-01-01,,1000,1000,1000\n");
  assert.ok(Number.isNaN(x.price));
});
