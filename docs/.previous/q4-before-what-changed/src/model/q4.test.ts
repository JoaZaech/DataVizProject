// node --test q4-trade/src/model/q4.test.ts      (from prototypes/; Node runs TypeScript directly)
// Expected figures come from docs/data-abstraction.md, docs/encoding/q4.md and docs/domain-situation.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listExtents, monthly, parseRows, partners, ranked, withZero, yearly, type Measure, type Row } from "./q4.ts";
import { signed, twh } from "../charts/format.ts";

const rows = parseRows(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const one = (v: number) => Math.round(v * 10) / 10;
const top = (year: number, by: Measure, n: number) => ranked(partners(rows, year), by).slice(0, n).map((p) => [p.name, one(p[by])]);

test("the file: 1826 days, 11 neighbours", () => {
  assert.equal(rows.length, 1826);
  assert.equal(rows[0].flows.length, 11);
});

test("net balance by year", () => {
  assert.deepEqual(yearly(rows).map((y) => [y.year, one(y.net!)]), [[2021, 20.0], [2022, 27.5], [2023, -8.6], [2024, -24.8], [2025, -18.2]]);
});

test("months: 60, their range, their net-import count, and each year adds up", () => {
  const months = monthly(rows);
  assert.equal(months.length, 60);
  assert.deepEqual([one(Math.min(...months.map((m) => m.net!))), one(Math.max(...months.map((m) => m.net!)))], [-5.5, 6.0]);
  for (const y of yearly(rows)) {
    const own = months.filter((m) => m.year === y.year);
    assert.ok(Math.abs(own.reduce((s, m) => s + m.net!, 0) - y.net!) < 1e-9);
  }
  assert.deepEqual([2021, 2022, 2023, 2024, 2025].map((y) => months.filter((m) => m.year === y && m.net! < 0).length), [3, 0, 7, 9, 11]);
  assert.equal(one(months.find((m) => m.id === "2023-04")!.net!), -0.1);
});

test("the month with the missing day: gross and net leave it out and agree", () => {
  const june = monthly(rows).find((m) => m.id === "2023-06")!;
  assert.deepEqual([one(june.imports), one(june.exports), one(june.net!)], [6.2, 2.6, -3.6]);
});

test("gross flows by year", () => {
  const total = (year: number, by: Measure) => one(partners(rows, year).reduce((s, p) => s + p[by], 0));
  assert.deepEqual([2021, 2022, 2023, 2024, 2025].map((y) => total(y, "exports")), [66.4, 72.7, 54.9, 50.1, 55.2]);
  assert.deepEqual([2021, 2022, 2023, 2024, 2025].map((y) => total(y, "imports")), [46.5, 45.2, 63.6, 74.9, 73.5]);
  assert.equal(total(2023, "net"), -8.7); // the ten neighbours with values on 2023-06-17
});

test("2025 rankings", () => {
  assert.deepEqual(top(2025, "imports", 3), [["France", 20.8], ["Netherlands", 11.8], ["Denmark", 11.2]]);
  assert.deepEqual(top(2025, "exports", 3), [["Austria", 12.6], ["Poland", 10.0], ["Czech Republic", 9.3]]);
  assert.deepEqual(top(2025, "net", 1), [["France", -20.0]]);
  assert.equal(ranked(partners(rows, 2025), "net").at(-1)!.name, "Poland");
});

test("list ranges hold every neighbour and year", () => {
  const e = listExtents(rows);
  assert.deepEqual([e.gross[0], one(e.gross[1])], [0, 20.8]);
  assert.deepEqual(e.net.map(one), [-20.0, 15.4]);
});

test("a tie ranks by name; a year with no values has no balance", () => {
  const tie = [{ name: "B", imports: 1, exports: 0, net: -1 }, { name: "A", imports: 1, exports: 0, net: -1 }];
  for (const by of ["imports", "exports", "net"] as const) assert.deepEqual(ranked(tie, by).map((p) => p.name), ["A", "B"]);
  const empty: Row[] = [{ date: "2030-01-01", net: null, flows: [{ name: "A", exp: null, imp: null }] }];
  assert.equal(yearly(empty)[0].net, null);
  assert.deepEqual(monthly(empty)[0], { id: "2030-01", year: 2030, month: 1, net: null, imports: 0, exports: 0 });
  assert.deepEqual(withZero([null]), [0, 0]);
  assert.deepEqual(withZero([2, 5]), [0, 5]);
});

test("figures: one decimal, sign from the printed value", () => {
  assert.deepEqual([signed(19.97), signed(-8.57), signed(-0.04), signed(0), twh(-20.03)], ["+20.0", "−8.6", "0.0", "0.0", "20.0"]);
});
