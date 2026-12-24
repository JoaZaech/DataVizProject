// Run from prototypes/: node --test q5-lulls/src/model/q5.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FILLERS, START, changes, corners, gap, isLow, parseDays, rangeText, signedText, spells, usual, windowAround, type Def } from "./q5.ts";

const days = parseDays(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const lowOf = (def: Def) => days.filter((d) => isLow(d, def));

test("the default definition counts 73 days; the corners add up per mode", () => {
  assert.equal(days.length, 1826);
  assert.equal(lowOf(START).length, 73);
  const n = corners(days, START);
  assert.equal(lowOf({ ...START, mode: "wind" }).length, n.both + n.windOnly);
  assert.equal(lowOf({ ...START, mode: "sun" }).length, n.both + n.sunOnly);
});

test("the gap: imports, gas and coal make up most of the missing wind, and the balance closes", () => {
  const g = gap(lowOf(START), changes(days, START));
  assert.equal(g.days, 73);
  assert.equal(g.compared, 73);
  assert.ok(g.by.wind < -350, `wind ${g.by.wind}`);
  for (const s of ["imports", "gas", "coal"] as const) assert.ok(g.by[s] > 80, `${s} ${g.by[s]}`);
  assert.ok(Math.abs(g.open - g.filled) < 0.05 * g.open, `open ${g.open}, filled ${g.filled}`);
  assert.equal(g.open, g.load - g.by.wind - g.by.solar);
  assert.equal(g.filled, FILLERS.reduce((s, k) => s + g.by[k], 0));
});

test("a day is never compared with low days, and thin winters are left out rather than guessed", () => {
  const def: Def = { mode: "sun", wind: 12, sun: 8 };
  const low = lowOf(def), g = gap(low, changes(days, def));
  assert.ok(g.compared < g.days);
  assert.ok(usual(days, def).every((b) => b === null || b.n >= 5));
});

test("spells, the drill-down window, nothing at all", () => {
  const low = lowOf(START), all = spells(low);
  assert.equal(all.reduce((s, e) => s + e.days, 0), low.length);
  const longest = all.reduce((a, b) => (b.days > a.days ? b : a));
  const w = windowAround(days, longest.id, START);
  assert.equal(w.length, longest.days + 20);
  assert.ok(w.some((d) => d.id === longest.id));
  assert.equal(windowAround(days, "2021-01-01", START)[0].id, "2021-01-01"); // the edge of the file
  assert.deepEqual(spells([]), []);
  const none = gap([], []);
  assert.deepEqual([none.days, none.compared, none.open, none.filled], [0, 0, 0, 0]);
});

test("the file is checked, and formats", () => {
  assert.throws(() => parseDays("date,gen_Biomass\n2021-01-01,1"), /no number/);
  assert.equal(rangeText(Date.parse("2022-11-29"), Date.parse("2022-12-01")), "29 Nov – 1 Dec 2022");
  assert.equal(signedText(172.5), "+173");
  assert.equal(signedText(-0.2), "0");
  assert.equal(signedText(-404), "−404");
});
