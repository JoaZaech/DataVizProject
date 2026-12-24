// The one place the data file is read. Parsing lives in the model, so the tests read the file the same way.
import csv from "../../data/data_cleaned.csv?raw";
import { parseRows, type Row } from "./model/q5";

export const loadRows = (): Row[] => parseRows(csv);
