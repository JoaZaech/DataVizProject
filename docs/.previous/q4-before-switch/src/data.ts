// The one place the data file is read.
import text from "../../data/data_cleaned.csv?raw";
import { parseRows, type Row } from "./model/q4.ts";
import { parseDays, type Day } from "./model/analysis.ts";

export const loadRows = (): Row[] => parseRows(text);
export const loadDays = (): Day[] => parseDays(text);
