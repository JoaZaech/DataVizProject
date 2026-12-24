// Run: node --test q3-nuclear/src/model/q3.test.ts  (from prototypes/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseRows } from "../parse.ts";
import { COUNTRIES, PARTS, WINDOWS, buckets, buildDays, changes, countryRows, inWindow, sourceRows, zeroDomain, type SeriesId } from "./q3.ts";

const days = buildDays(parseRows(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8")));
const c = changes(days);
const one = (v: number | null) => Math.round(v! * 10) / 10 || 0;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.05, `${a} != ${b}`);

test("windows are 365 and 366 days", () => {
  assert.deepEqual(WINDOWS.map((w) => inWindow(days, w).length), [365, 366]);
});

test("before, after and change match docs/encoding/q3.md", () => {
  const got = (["nuclear", "netImports", "renewables", "gas", "coal"] as SeriesId[]).map((id) => [one(c[id].before), one(c[id].after), one(c[id].change)]);
  assert.deepEqual(got, [[81, 0, -81], [-59.6, 51.4, 111], [653.9, 739.6, 85.7], [116.3, 149.6, 33.3], [441.5, 284.8, -156.7]]);
});

test("parts add up to their group, countries add up to net imports", () => {
  for (const [group, parts] of Object.entries(PARTS))
    near(parts.reduce((s, p) => s + c[p].change!, 0), c[group as SeriesId].change!);
  near(COUNTRIES.reduce((s, id) => s + c[id].change!, 0), c.netImports.change!);
});

test("rows: nuclear first, parts under their group, demand last; countries by rise", () => {
  const ids = sourceRows(c).map((r) => r.id);
  assert.deepEqual(ids.slice(0, 3), ["nuclear", "netImports", "renewables"]);
  assert.equal(ids[3], "windOn");
  assert.equal(ids.at(-1), "load");
  assert.equal(countryRows(c)[0], "France");
});

test("buckets cover each window once, on one shared calendar", () => {
  for (const [interval, n] of [["month", [13, 13]], ["week", [52, 52]], ["day", [365, 366]]] as const) {
    const years = WINDOWS.map((w) => buckets(days, w, interval));
    assert.deepEqual(years.map((y) => y.length), n);
    for (const y of years) y.forEach((b, i) => assert.equal(b.from, i ? y[i - 1].to : 0));
    assert.deepEqual(years.map((y) => y.at(-1)!.to), [365, 366]);
  }
});

test("zeroDomain holds zero and rounds outward", () => {
  assert.deepEqual(zeroDomain([-59, 111], 100), [-100, 200]);
  assert.deepEqual(zeroDomain([0], 5), [0, 5]);
});
