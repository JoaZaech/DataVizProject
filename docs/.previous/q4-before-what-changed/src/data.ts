// The one place the data file is read.
import text from "../../data/data_cleaned.csv?raw";
import { parseRows, type Row } from "./model/q4.ts";

export const loadRows = (): Row[] => parseRows(text);
