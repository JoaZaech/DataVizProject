// Pins the figures of docs/encoding/q2.md on the real file. Run: node --test q2-prices/src/model/q2.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyse, compare, crisisMonths, monthly, parseRows, type Field, type Row } from "./q2.ts";

const rows = parseRows(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const a = analyse(rows);
const r = Math.round;

test("the crisis range and how bad it was", () => {
  assert.deepEqual([a.crisis.first.key, a.crisis.last.key, a.crisis.months], ["2021-09", "2022-12", 16]);
  assert.deepEqual([r(a.crisis.values.price), a.crisis.values.days, a.crisis.values.dear, r(a.high)], [218, 487, 179, 225]);
});

test("before, during and after on the same months", () => {
  const c = compare(a, null);
  assert.deepEqual(c.map((x) => x.year), [2021, 2022, 2025]);
  assert.deepEqual(c[0].months, [1, 2, 3, 4, 5, 6, 7, 8]);
  const row = (f: Field | "highest" | "dear") => c.map((x) => r(x.values[f]));
  assert.deepEqual(row("price"), [62, 238, 89]);
  assert.deepEqual(row("coal"), [366, 443, 261]);
  assert.deepEqual(row("gas"), [168, 136, 150]);
  assert.deepEqual(row("nuclear"), [179, 89, 0]);
  assert.deepEqual(row("exports"), [35, 74, -57]);
  assert.deepEqual(row("france"), [-21, 16, -49]);
  assert.deepEqual(row("dear"), [0, 101, 1]);
});

test("one month against the same month of the first and last year", () => {
  assert.deepEqual(compare(a, "2022-08").map((x) => [x.year, x.values.days, r(x.values.price)]), [[2021, 31, 83], [2022, 31, 465], [2025, 31, 77]]);
  assert.deepEqual(compare(a, "2021-03").map((x) => x.year), [2021, 2025]);
});

test("a crisis that has not ended runs to the last month", () => {
  const made = monthly([10, 500, 500, 10].flatMap((price, i): Row[] =>
    [{ t: Date.UTC(2030, i, 1), price } as Row]));
  const c = crisisMonths(made, 50, 0, 60, "2030-02");
  assert.deepEqual([c.first.key, c.last.key], ["2030-02", "2030-04"]);
});

test("a gap is skipped, not read as zero", () => {
  const [x] = parseRows("date,price_Germany/Luxembourg,gen_Lignite,gen_Hard coal\n2030-01-01,,1000,\n");
  assert.ok(Number.isNaN(x.price) && Number.isNaN(x.coal) && Number.isNaN(x.exports));
});
