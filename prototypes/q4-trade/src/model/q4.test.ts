// node --test q4-trade/src/model/q4.test.ts      (from prototypes/; Node runs TypeScript directly)
// Expected figures come from docs/data-abstraction.md, docs/encoding/q4.md and docs/domain-situation.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { extentsOf, listExtents, monthly, parseRows, partners, ranked, withZero, yearly, type Measure, type Row } from "./q4.ts";
import { signed, twh } from "../charts/format.ts";
import { change, detail, made, monthsName, parseDays, periodName, shifted, windowPartners, type Range } from "./analysis.ts";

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

// Analysis
const days = parseDays(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const all: Range = ["2021-01", "2025-12"];

test("the importing months against the same months of the export years", () => {
  const c = change(days, ["2022-08", "2024-03"]);
  assert.deepEqual(c.months, ["2023-04", "2023-05", "2023-06", "2023-07", "2023-08", "2023-09", "2023-10", "2024-03"]);
  assert.ok(c.importing);
  const year = change(days, ["2023-04", "2023-10"]); // seven months, all importing
  assert.deepEqual([year.now.net!, year.now.demand, made(year.now), year.now.nuclear, year.now.coal].map(Math.round), [-97, 1192, 1119, 5, 263]);
  assert.ok(year.before.nuclear > 80 && year.before.coal > 350 && made(year.before) > year.before.demand);
});

test("with no importing month, all chosen months are compared", () => {
  const c = change(days, ["2022-02", "2022-02"]);
  assert.deepEqual([c.importing, c.months], [false, ["2022-02"]]);
});

test("months in words: runs, and a count when there are many", () => {
  assert.equal(monthsName(["2023-04", "2023-05", "2023-06", "2024-03"]), "Apr–Jun 2023, Mar 2024");
  assert.equal(monthsName(["2021-05", "2021-07", "2023-04"]), "3 importing months");
});

test("detail: days up to three months, weeks up to six, months beyond", () => {
  assert.deepEqual([detail(days, ["2023-04", "2023-06"]).grain, detail(days, ["2023-04", "2023-06"]).steps.length], ["Day", 91]);
  assert.equal(detail(days, ["2023-04", "2023-09"]).grain, "Week");
  assert.deepEqual([detail(days, all).grain, detail(days, all).steps.length], ["Month", 60]);
});

test("the window stays inside the data and at least a month long", () => {
  const ids = monthly(rows).map((m) => m.id);
  assert.deepEqual(shifted(ids, ["2021-02", "2021-04"], "move", -5), ["2021-01", "2021-03"]);
  assert.deepEqual(shifted(ids, ["2025-10", "2025-11"], "move", 9), ["2025-11", "2025-12"]);
  assert.deepEqual(shifted(ids, ["2022-03", "2022-05"], "start", 9), ["2022-05", "2022-05"]);
  assert.deepEqual(shifted(ids, ["2022-03", "2022-05"], "end", -9), ["2022-03", "2022-03"]);
});

test("list ranges over all windows of a length hold every year", () => {
  const e = extentsOf(windowPartners(rows, monthly(rows).map((m) => m.id), 12));
  const y = listExtents(rows);
  assert.ok(e.gross[1] >= y.gross[1] - 1e-9 && e.net[0] <= y.net[0] + 1e-9 && e.net[1] >= y.net[1] - 1e-9);
});

test("period names", () => {
  assert.deepEqual(
    ([["2023-01", "2023-12"], all, ["2023-04", "2023-04"], ["2023-04", "2023-12"], ["2022-04", "2023-03"]] as Range[]).map(periodName),
    ["2023", "2021–2025", "Apr 2023", "Apr–Dec 2023", "Apr 2022 – Mar 2023"]);
});
