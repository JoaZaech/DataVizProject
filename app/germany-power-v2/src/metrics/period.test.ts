import assert from "node:assert/strict";
import test from "node:test";
import { bounds, periodOf, step, syncPeriod, windowOf, yearsIn } from "./period.ts";

const from = (o: Record<string, string>) => (k: string) => o[k] ?? null;

test("a day sets its month and year", () => {
  assert.deepEqual(syncPeriod({ day: "2022-08-26" }), { day: "2022-08-26", month: "2022-08", months: "2022-08:2022-08", year: "2022" });
});
test("a run of months over two years has no year", () => {
  assert.equal(syncPeriod({ months: "2022-11:2023-02", year: null }).year, null);
});
test("choosing a year drops finer picks", () => {
  assert.deepEqual(syncPeriod({ year: 2023 }), { year: 2023, day: null, month: null, months: null });
});
test("bounds and stepping", () => {
  assert.equal(bounds(from({ month: "2024-02" }))!.to, "2024-02-29");
  assert.deepEqual(step(from({ month: "2022-12" }), 1, 2021, 2025), { month: "2023-01" });
  assert.equal(step(from({ year: "2025" }), 1, 2021, 2025), null);
});

test("a pick becomes a stretch, and the stretch says the same period back", () => {
  assert.deepEqual(periodOf(windowOf({ year: "2022" })!), { day: null, month: null, months: null, year: "2022" });
  assert.deepEqual(periodOf(windowOf({ month: "2022-03" })!), { day: null, month: "2022-03", months: "2022-03:2022-03", year: "2022" });
  assert.deepEqual(periodOf(windowOf({ day: "2022-03-09" })!).month, "2022-03");
  assert.deepEqual(periodOf(windowOf({ months: "2021-11:2022-02" })!), { day: null, month: null, months: "2021-11:2022-02", year: null });
  assert.deepEqual(yearsIn(windowOf({ months: "2021-11:2022-02" })!), [2021, 2022]);
  assert.equal(windowOf({ year: null, month: null }), null);
});
