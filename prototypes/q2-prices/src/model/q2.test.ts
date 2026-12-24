// Pins the figures of docs/encoding/q2.md on the real file. Run: node --test q2-prices/src/model/q2.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyse, breakdown, crisisAt, daysIn, monthKey, monthly, parseRows, shareBelow, stretches, type Row } from "./q2.ts";

const rows = parseRows(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const a = analyse(rows);
const r = Math.round, r2 = (v: number) => Math.round(v * 100) / 100;
const range = (line: number) => stretches(a.months, line).map((s) => `${s.first.key}/${s.last.key}`);
const month = (key: string) => rows.filter((x) => monthKey(x.t) === key);

test("the line starts at three quarters of the days", () => {
  assert.equal(a.start, 130);
  assert.equal(r(shareBelow(rows, 130) * 100), 74);
  assert.equal(monthKey(a.before.at(-1)!.t), "2021-08");
});

test("the crisis range follows the line", () => {
  assert.deepEqual(range(130), ["2021-10/2022-12"]);
  assert.deepEqual(range(100), ["2021-09/2023-04", "2023-09/2023-09", "2024-11/2025-02", "2025-11/2025-11"]);
  assert.deepEqual(range(225), ["2022-03/2022-03", "2022-07/2022-12"]);
  const c = crisisAt(a, 130).main!;
  assert.deepEqual([c.first.key, c.last.key, c.months, c.days.length], ["2021-10", "2022-12", 15, 457]);
  assert.equal(crisisAt(a, 1000).main, null);
});

test("breakdown: the four steps add up, and quantities explain little of the crisis", () => {
  const b = breakdown(month("2022-08"), a.before, a.beta);
  assert.equal(r2(a.beta), 0.07);
  assert.equal(r(b.from + b.steps.reduce((s, x) => s + x.euro, 0)), r(b.to));
  assert.deepEqual([r(b.from), r(b.to), ...b.steps.map((s) => r(s.euro))], [62, 465, -11, 5, 6, 404]);
});

test("quantities stay a small part even at the crisis sensitivity", () => {
  const b = breakdown(daysIn(rows, crisisAt(a, a.start).main!), a.before, 0.29);
  const quantities = b.steps.slice(0, 3).reduce((s, x) => s + x.euro, 0);
  assert.ok(Math.abs(quantities) < 10 && b.steps[3].euro > 150);
});

test("imports are the sum over the countries, valued at the German price", () => {
  const day = rows[0];
  assert.ok(Math.abs(day.importValue - (day.imports * day.price) / 1000) < 1e-9);
  assert.ok(day.imports > 0 && day.exports > 0);
  assert.equal(r(day.France), 4); // 4,206 MWh in the file
  // net exports from the countries stay within 1 GWh of the file's own column
  const net = readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8").split("\n");
  const at = net[0].split(",").indexOf("flow_Net export");
  assert.ok(rows.every((x, i) => !Number.isFinite(x.exports) || Math.abs(x.exports - x.imports - Number(net[i + 1].split(",")[at]) / 1000) < 1));
});

test("a short dip does not end a stretch, three months do", () => {
  const made = (prices: number[]) => monthly(prices.map((price, i) => ({ t: Date.UTC(2030, i, 1), price }) as Row));
  const at = (prices: number[]) => stretches(made(prices), 100).map((s) => `${s.first.key.slice(5)}-${s.last.key.slice(5)}`);
  assert.deepEqual(at([200, 50, 50, 200]), ["01-04"]);
  assert.deepEqual(at([200, 50, 50, 50, 200]), ["01-01", "05-05"]);
  assert.equal(daysIn(rows, stretches(a.months, 130)[0]).length, 457);
});

test("a gap is skipped, not read as zero", () => {
  const [x] = parseRows("date,price_Germany/Luxembourg,gen_Lignite,gen_Hard coal\n2030-01-01,,1000,\n");
  assert.ok(Number.isNaN(x.price) && Number.isNaN(x.coal) && Number.isNaN(x.exports));
});
