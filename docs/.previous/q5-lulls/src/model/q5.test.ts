// Pins every figure the page shows. Run from prototypes/: node --test q5-lulls/src/model/q5.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildDays, episodes, euroText, highest, lowCut, lowDays, parseRows, percentText, priceDomain,
  rangeText, supplyDomain, topEpisodes, wholeText, yearAverage, type Day,
} from "./q5.ts";

const rows = parseRows(readFileSync(new URL("../../../data/data_cleaned.csv", import.meta.url), "utf8"));
const days = buildDays(rows);
const cut = lowCut(days);
const low = lowDays(days, cut);
const all = episodes(low);
const YEARS = [2021, 2022, 2023, 2024, 2025];
const rounded = (a: { value: number }[]) => a.map((d) => Math.round(d.value));
const perYear = <T extends { year: number }>(items: T[]) => YEARS.map((y) => items.filter((d) => d.year === y).length);

test("rows and the low-day cut (data card: 1826 days, p10 = 0.189, 183 low days)", () => {
  assert.equal(days.length, 1826);
  assert.equal(cut.toFixed(3), "0.189");
  assert.equal(low.length, 183);
  assert.deepEqual(perYear(low), [63, 34, 25, 26, 35]);
  assert.equal(low.filter((d) => d.netImports === null).length, 0);
});

test("year price averages (encoding doc)", () => {
  const p = yearAverage(low, "price");
  assert.deepEqual(p.map((d) => +d.value.toFixed(2)), [137.55, 324.38, 150.27, 141.36, 143.22]);
  assert.deepEqual(p.map((d) => d.days), [63, 34, 25, 26, 35]);
});

test("year averages of the three supply measures (encoding doc)", () => {
  // The encoding doc prints 797 for 2024; the file gives 797.50, which rounds to 798.
  assert.deepEqual(rounded(yearAverage(low, "conventional")), [1013, 984, 963, 798, 797]);
  assert.equal(yearAverage(low, "conventional")[3].value.toFixed(2), "797.50");
  assert.deepEqual(rounded(yearAverage(low, "netImports")), [-1, 4, 47, 181, 189]);
  assert.deepEqual(rounded(yearAverage(low, "together")), [1012, 988, 1011, 979, 986]);
});

test("ranges and the highest day", () => {
  assert.deepEqual(priceDomain(low).map(Math.round), [0, 515]);
  assert.deepEqual(supplyDomain(low).map(Math.round), [-126, 1270]);
  const top = highest(low)!;
  assert.equal(top.id, "2022-08-19");
  assert.equal(top.price, 515.1);
  assert.equal(percentText(top.share), "17.5");
});

test("episodes (encoding doc: 92, 45 of one day, the longest 10)", () => {
  assert.equal(all.length, 92);
  assert.deepEqual(perYear(all), [32, 17, 11, 14, 18]);
  assert.equal(all.filter((e) => e.days === 1).length, 45);
  assert.equal(Math.max(...all.map((e) => e.days)), 10);
  assert.equal(all.reduce((s, e) => s + e.days, 0), low.length);
});

test("the table: two highest-priced episodes of each year, as in the encoding doc", () => {
  assert.deepEqual(
    topEpisodes(all).map((e) => [rangeText(e.first, e.last), e.days, wholeText(e.peak), wholeText(e.conventional), wholeText(e.netImports)]),
    [
      ["19 Aug 2022", 1, "515", "693", "120"],
      ["8–17 Dec 2022", 10, "444", "1,031", "−45"],
      ["20–22 Dec 2021", 3, "432", "1,150", "−83"],
      ["11–13 Dec 2024", 3, "395", "870", "279"],
      ["16–17 Dec 2021", 2, "344", "1,060", "26"],
      ["20–21 Jan 2025", 2, "231", "873", "184"],
      ["4–7 Nov 2024", 4, "231", "792", "252"],
      ["15–18 Jan 2025", 4, "222", "837", "194"],
      ["23–28 Jan 2023", 6, "203", "1,019", "9"],
      ["20 Jan 2023", 1, "181", "1,004", "51"],
    ],
  );
});

const d = (id: string, price: number, netImports: number | null = 10): Day => {
  const time = Date.parse(`${id}T00:00:00Z`);
  return { id, time, year: new Date(time).getUTCFullYear(), share: 0.1, price, conventional: 100, netImports, together: netImports === null ? null : 100 + netImports };
};

test("edge cases: nothing, one day, a one-day gap, a new year, a missing flow", () => {
  assert.deepEqual(episodes([]), []);
  assert.deepEqual(topEpisodes([]), []);
  assert.deepEqual(yearAverage([], "price"), []);
  assert.equal(highest([]), undefined);
  assert.deepEqual(episodes([d("2021-01-01", 5), d("2021-01-03", 6)]).map((e) => e.days), [1, 1]);
  const over = episodes([d("2021-12-31", 5), d("2022-01-01", 9)]);
  assert.deepEqual([over.length, over[0].days, over[0].year], [1, 2, 2022]); // the year of its dearest day
  const [e] = episodes([d("2021-01-01", 5, null), d("2021-01-02", 6, 30)]);
  assert.equal(e.netImports, 30);
  assert.equal(episodes([d("2021-01-01", 5, null)])[0].netImports, null);
  assert.deepEqual(yearAverage([d("2021-01-01", 5, null)], "netImports"), []);
  assert.equal(wholeText(null), "–");
});

test("formats", () => {
  const t = (s: string) => Date.parse(`${s}T00:00:00Z`);
  assert.equal(rangeText(t("2022-11-29"), t("2022-12-01")), "29 Nov – 1 Dec 2022");
  assert.equal(rangeText(t("2021-12-30"), t("2022-01-02")), "30 Dec 2021 – 2 Jan 2022");
  assert.equal(euroText(515.1), "€515");
  assert.equal(euroText(-54.2), "−€54");
  assert.equal(euroText(-0.2), "€0");
  assert.equal(wholeText(-0.807589), "−1");
  assert.equal(wholeText(-0.2), "0");
});
