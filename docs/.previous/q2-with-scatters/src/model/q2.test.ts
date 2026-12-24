// Pins the figures of docs/encoding/q2.md on the real file. Run: node --test q2-prices/src/model/q2.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyse, correlation, monthKey, parseRows, priceDomain } from "./q2.ts";

const rows = parseRows(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const a = analyse(rows);
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
const r = Math.round, r2 = (v: number) => Math.round(v * 100) / 100;

test("counts and area", () => {
  assert.equal(rows.length, 1826);
  assert.equal(a.months.length, 60);
  assert.deepEqual([r(a.low), r(a.high)], [47, 225]);
});

test("the dearest day is on the highest-day line", () => {
  const top = a.months.reduce((x, y) => (y.high.value > x.high.value ? y : x));
  assert.deepEqual([top.key, day(top.high.t), r(top.high.value), r(top.price)], ["2022-08", "2022-08-26", 699, 465]);
});

test("residual load is demand minus wind and solar", () => {
  assert.ok(rows.every((x) => Math.abs(x.residual - (x.load - x.wind - x.solar)) < 0.1)); // GWh; the source rounds by up to 55 MWh
});

test("drivers first, each group strongest first", () => {
  assert.deepEqual(a.correlations.map((c) => [c.id, r2(c.r)]),
    [["residual", 0.73], ["wind", -0.47], ["load", 0.34], ["solar", -0.17], ["coal", 0.72], ["gas", 0.52], ["imports", 0.39]]);
  assert.deepEqual(a.correlations[0].years.map((y) => r2(y.r)), [0.49, 0.54, 0.89, 0.81, 0.91]);
});

test("residual load still leads when each month's average is taken out", () => {
  const means = new Map<string, number[]>();
  const within = (get: (x: (typeof rows)[number]) => number) => {
    means.clear();
    for (const x of rows) { const k = monthKey(x.t); means.set(k, [...(means.get(k) ?? []), get(x)]); }
    return rows.map((x) => { const m = means.get(monthKey(x.t))!; return get(x) - m.reduce((s, v) => s + v, 0) / m.length; });
  };
  const price = within((x) => x.price);
  const at = (id: "residual" | "wind" | "load" | "solar") => Math.abs(correlation(within((x) => x[id]).map((v, i) => [v, price[i]])));
  assert.equal(r2(at("residual")), 0.72);
  assert.ok(at("residual") > Math.max(at("wind"), at("load"), at("solar")));
});

test("the price axis follows what is shown", () => {
  assert.deepEqual(priceDomain(a, { month: true, high: true }).map(r), [0, 699]);
  assert.deepEqual(priceDomain(a, { month: true, high: false }).map(r), [0, 465]);
});

test("a gap is skipped, not read as zero", () => {
  const [x] = parseRows("date,price_Germany/Luxembourg,gen_Lignite,gen_Hard coal\n2030-01-01,,1000,\n");
  assert.ok(Number.isNaN(x.price) && Number.isNaN(x.coal) && Number.isNaN(x.imports));
  assert.equal(r2(correlation([[1, 2], [2, 4], [NaN, 9]])), 1);
});
