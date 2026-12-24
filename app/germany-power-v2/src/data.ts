// The data seam: the only place rows come from. The build team swaps this body for a fetch; no chart changes.
import csv from "../data/data_cleaned.csv?raw";
import { daily, grouped } from "./metrics/q1";
import { analyse, parseRows as parsePrices } from "./metrics/q2";
import { buildDays } from "./metrics/q3";
import { parseRows as parseSupply } from "./metrics/q3-parse";
import { monthly, parseRows as parseTrade, yearly } from "./metrics/q4";
import { parseDays as parseAnalysis } from "./metrics/analysis";
import { parseDays as parseLulls } from "./metrics/q5";

export const loadCsv = async (): Promise<string> => csv;

/** Every tab's rows, parsed once. */
export function parse(text: string) {
  const days = daily(text), trade = parseTrade(text);
  return {
    renewables: { day: days, week: grouped(days, "week"), month: grouped(days, "month") },
    prices: analyse(parsePrices(text)),
    nuclear: buildDays(parseSupply(text)),
    trade: { rows: trade, days: parseAnalysis(text), years: yearly(trade), months: monthly(trade) },
    lulls: parseLulls(text),
    last: days[days.length - 1].start,
  };
}
export type Data = ReturnType<typeof parse>;
