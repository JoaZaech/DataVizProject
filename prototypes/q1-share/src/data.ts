// The data seam: the one place the data file is read.
import csv from "../../data/data_cleaned.csv?raw";
import { daily, type Period } from "./model/q1.ts";

export const loadDays = (): Period[] => daily(csv);
