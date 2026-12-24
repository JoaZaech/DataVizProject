// The one place the data file is read. Vite bundles it into the built page.
import text from "../../data/data_cleaned.csv?raw";
import { parseRows } from "./parse.ts";

export const loadRows = () => parseRows(text);
