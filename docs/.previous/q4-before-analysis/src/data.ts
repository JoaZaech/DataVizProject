// The one place the data file is read.
import text from "../../data/data_cleaned.csv?raw";
import { parseRows, type Row } from "./model/q4.ts";
import { parseFactors, type Factor } from "./model/why.ts";

export const loadRows = (): Row[] => parseRows(text);
export const loadFactors = (): Factor[] => parseFactors(text);
