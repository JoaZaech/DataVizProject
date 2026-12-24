// The one place the data file is read.
import csv from "../../data/data_cleaned.csv?raw";
import { parseRows } from "./model/q2";

export const loadRows = () => parseRows(csv);
