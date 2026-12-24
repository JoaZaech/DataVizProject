// Pins the figures of docs/encoding/q2.md on the real file. Run: node --test q2-prices/src/model/q2.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyse, monthKey, parseRows, priceDomain } from "./q2.ts";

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
  assert.ok(rows.every((x) => Math.abs(x.residual - (x.demand - x.windsolar)) < 0.1)); // GWh; the source rounds by up to 55 MWh
});

// The finding the day-by-day charts rest on: inside a month, price and residual load rise and fall together.
test("price follows residual load from day to day in nearly every month", () => {
  const r = a.months.map((m) => {
    const days = rows.filter((x) => monthKey(x.t) === m.key);
    const mean = (f: "price" | "residual") => days.reduce((s, x) => s + x[f], 0) / days.length;
    const p = mean("price"), l = mean("residual");
    const sum = (get: (x: (typeof days)[number]) => number) => days.reduce((s, x) => s + get(x), 0);
    return sum((x) => (x.price - p) * (x.residual - l)) / Math.sqrt(sum((x) => (x.price - p) ** 2) * sum((x) => (x.residual - l) ** 2));
  });
  assert.equal(r.filter((v) => v > 0.7).length, 58);
  assert.ok(r.every((v) => v > 0.5));
});

test("the price axis follows what is shown", () => {
  assert.deepEqual(priceDomain(a, { month: true, high: true }).map(r), [0, 699]);
  assert.deepEqual(priceDomain(a, { month: true, high: false }).map(r), [0, 465]);
});

test("a gap is skipped, not read as zero", () => {
  const [x] = parseRows("date,price_Germany/Luxembourg,gen_Wind onshore,gen_Wind offshore,gen_Photovoltaics\n2030-01-01,,1000,,1000\n");
  assert.ok(Number.isNaN(x.price) && Number.isNaN(x.windsolar) && Number.isNaN(x.residual));
});
