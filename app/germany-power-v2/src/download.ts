// The days behind a page's figures, as a CSV file, the way SMARD offers its data.
import type { Day } from "./metrics/q5";

const round = (v: number | null) => (v === null ? "" : Math.round(v * 1000) / 1000);

export function csv(days: Day[]): string {
  if (!days.length) return "";
  const sources = Object.keys(days[0].gwh).sort();
  const head = ["date", "price_eur_mwh", ...sources.map((s) => `${s}_gwh`)];
  const rows = days.map((d) => [d.id, d.price, ...sources.map((s) => round(d.gwh[s as keyof Day["gwh"]]))]);
  return ["# Source: Bundesnetzagentur | SMARD.de", head.join(","), ...rows.map((r) => r.join(","))].join("\n");
}

export function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
