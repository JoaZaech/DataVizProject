// node --test q1-share/src/model/q1.test.ts   (expected figures from a separate pandas run)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MIN_SPAN, countOver, daily, grainFor, grouped, trend, within } from "./q1.ts";

const days = daily(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const months = grouped(days, "month"), weeks = grouped(days, "week");
const one = (v: number) => Number(v.toFixed(1));

test("days, full weeks and months", () => {
  assert.deepEqual([days.length, weeks.length, months.length], [1826, 260, 60]);
  assert.equal(new Date(weeks[0].start).toISOString().slice(0, 10), "2021-01-04");
});

test("the 12-month mean covers every month", () => {
  const t = trend(months);
  assert.equal(t.length, 60);
  assert.deepEqual([one(t[0].value), t[0].n, one(t[59].value), t[59].n], [36.9, 1, 61.6, 12]);
});

test("months over half", () => {
  assert.equal(countOver(months, "share", 50), 39);
  assert.equal(countOver(months, "windSolar", 50), 8);
});

test("February 2022", () => {
  const m = months[13];
  assert.deepEqual([m.total, m.total - m.conventional, m.share, m.wind, m.solar].map(one), [46.9, 27.5, 58.5, 20.7, 2.2]);
});

test("zoom picks the grain and stays inside the data", () => {
  const D = 86_400_000;
  assert.deepEqual([grainFor(1826 * D), grainFor(300 * D), grainFor(60 * D)], ["month", "week", "day"]);
  assert.deepEqual(within([0, 1], [0, 100 * D]), [0, MIN_SPAN]); // too narrow, at the left edge
  assert.deepEqual(within([90 * D, 130 * D], [0, 100 * D]), [60 * D, 100 * D]); // past the right edge
});

test("a missing column is an error, not a zero", () => {
  assert.throws(() => daily("date,gen_Wind offshore\n2021-01-01,1"), /no column/);
});
