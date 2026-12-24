import assert from "node:assert/strict";
import test from "node:test";
import { normalize, read, toggle } from "./pins.ts";

const choice = (params: string) => ({ tab: "prices", panel: "price", params: normalize(params) });

test("the same chart with other choices is another pin, two to a row", () => {
  const three = [2021, 2023, 2025].reduce((pins, y) => toggle(pins, choice(`tab=prices&year=${y}`)), [] as ReturnType<typeof toggle>);
  assert.deepEqual(three.map((p) => [p.x, p.y]), [[0, 0], [6, 0], [0, 12]]);
});

test("pinning the same choices again takes it off, in any order", () => {
  assert.deepEqual(toggle(toggle([], choice("tab=prices&year=2021")), choice("year=2021&tab=prices")), []);
});

test("broken storage gives an empty board", () => {
  assert.deepEqual(read("{"), []);
  assert.deepEqual(read('[{"tab":"prices"},null]'), []);
});
