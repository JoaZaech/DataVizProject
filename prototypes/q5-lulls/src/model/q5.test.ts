// Run from prototypes/: node --test q5-lulls/src/model/q5.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FILLERS, LINKS, START, changes, correlations, deviations, gap, histogram, isLow, shareUnder, typical, parseDays, lowMonths, monthAround, monthText, signedText, usual, type Def } from "./q5.ts";

const days = parseDays(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const lowOf = (def: Def) => days.filter((d) => isLow(d, def));

test("the default definition counts 73 days; one threshold alone takes more", () => {
  assert.equal(days.length, 1826);
  assert.equal(lowOf(START).length, 73);
  assert.equal(lowOf({ ...START, mode: "wind" }).length, 428);
  assert.equal(lowOf({ ...START, mode: "sun" }).length, 501);
});

test("what a threshold means: the darkened part of the picture is the days under it", () => {
  for (const key of ["wind", "sun"] as const) {
    const counts = histogram(days, key), under = counts.slice(0, START[key]).reduce((a, b) => a + b, 0);
    assert.equal(counts.reduce((a, b) => a + b, 0), days.length);
    assert.equal(under, days.filter((d) => d[key] <= START[key]).length);
    assert.equal(shareUnder(days, key, START[key]), (100 * under) / days.length);
  }
  assert.ok(typical(days, "sun").winter < 5 && typical(days, "sun").summer > 18); // solar is a season, wind less so
  assert.ok(typical(days, "wind").winter > typical(days, "wind").summer);
});

test("what moves together: wind against imports, coal and price; the matrix mirrors itself", () => {
  const m = correlations(deviations(days)), at = (a: (typeof LINKS)[number], b: (typeof LINKS)[number]) => m[LINKS.indexOf(a)][LINKS.indexOf(b)];
  assert.ok(at("wind", "imports") < -0.75 && at("wind", "coal") < -0.6 && at("wind", "price") < -0.55);
  assert.ok(at("coal", "price") > 0.6 && Math.abs(at("solar", "price")) < 0.2);
  assert.equal(at("gas", "coal"), at("coal", "gas"));
  assert.ok(Math.abs(at("wind", "wind") - 1) < 1e-9);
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

test("months with low days, the drill-down window, nothing at all", () => {
  const low = lowOf(START), all = lowMonths(low);
  assert.equal(all.reduce((s, m) => s + m.days, 0), low.length);
  assert.equal(new Set(all.map((m) => monthText(m.first))).size, all.length);
  const dec = monthAround(days, "2022-12-12");
  assert.deepEqual([dec[0].id, dec.at(-1)!.id], ["2022-11-28", "2023-01-03"]);
  assert.equal(monthAround(days, "2021-01-01")[0].id, "2021-01-01"); // the edge of the file
  assert.deepEqual(lowMonths([]), []);
  const none = gap([], []);
  assert.deepEqual([none.days, none.compared, none.open, none.filled], [0, 0, 0, 0]);
});

test("the file is checked, and formats", () => {
  assert.throws(() => parseDays("date,gen_Biomass\n2021-01-01,1"), /no number/);
  assert.equal(monthText(Date.parse("2022-11-29")), "Nov 2022");
  assert.equal(signedText(172.5), "+173");
  assert.equal(signedText(-0.2), "0");
  assert.equal(signedText(-404), "−404");
});
