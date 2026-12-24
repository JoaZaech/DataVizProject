// The chosen months in figures, and the days inside them sorted by one factor at a time:
// how often Germany imported on such days, and the balance of an average such day.
import * as d3 from "d3";
import type { PanelBox } from "../../../kit/kit";
import type { BandResult, Figures } from "../model/analysis.ts";
import { signed, twh } from "./format.ts";
import { side } from "./parts.ts";

const whole = (v: number) => Math.round(v).toLocaleString("en-US").replace("-", "−");
const percent = (v: number) => `${Math.round(v * 100)} %`;

export function drawFigures(box: PanelBox, f: Figures) {
  const short = f.demand - f.generation;
  const price = (v: number | null) => (v === null ? "–" : `€${whole(v)}`);
  const cards = [
    { label: "Net balance", value: f.net === null ? "–" : signed(f.net), unit: "TWh", note: `net import on ${f.importDays} of ${f.days} days` },
    { label: "Demand", value: twh(f.demand), unit: "TWh", note: "used in Germany" },
    { label: "German generation", value: twh(f.generation), unit: "TWh", note: `${twh(short)} TWh ${short > 0 ? "less" : "more"} than demand` },
    { label: "Day-ahead price, Germany", value: price(f.priceDE), unit: "per MWh", note: "average of the days" },
    { label: "Day-ahead price, neighbours", value: price(f.priceNb), unit: "per MWh", note: f.priceDE === null || f.priceNb === null ? "" : `Germany €${whole(Math.abs(f.priceDE - f.priceNb))} ${f.priceDE > f.priceNb ? "dearer" : "cheaper"}` },
  ];
  const card = d3.select(box.el).selectAll<HTMLDivElement, null>("div.cards").data([null]).join("div").attr("class", "cards")
    .selectAll<HTMLDivElement, (typeof cards)[number]>("div.card").data(cards).join("div").attr("class", "card");
  card.html("");
  card.append("div").attr("class", "k-label").text((d) => d.label);
  const figure = card.append("div").attr("class", "k-figure");
  figure.append("strong").text((d) => d.value);
  figure.append("span").attr("class", "k-unit").text((d) => d.unit);
  card.append("div").attr("class", "k-unit").text((d) => d.note);
}

/** `most`: the largest daily balance of all three tables, so their bars compare. */
export function drawBands(box: PanelBox, rows: BandResult[], heading: string, most: number) {
  const table = d3.select(box.el).selectAll<HTMLTableElement, null>("table").data([null]).join("table").attr("class", "bands");
  table.html("");
  const head = table.append("thead").append("tr");
  for (const [text, span] of [[heading, 1], ["Import days", 1], ["Balance per day, GWh", 2]] as const) head.append("th").attr("colspan", span).text(text);
  const row = table.append("tbody").selectAll("tr").data(rows).join("tr").classed("none", (d) => !d.days);
  row.append("th").attr("scope", "row").text((d) => d.label);
  const share = row.append("td").attr("class", "share");
  share.append("strong").text((d) => (d.importShare === null ? "–" : percent(d.importShare)));
  share.append("span").text((d) => ` of ${d.days}`);
  row.append("td").attr("class", "amount").text((d) => (d.net === null ? "" : `${d.net > 0 ? "+" : ""}${whole(d.net)}`));
  row.append("td").attr("class", "bar").append("b")
    .style("left", (d) => `${50 - ((d.net ?? 0) < 0 ? (Math.abs(d.net!) / most) * 50 : 0)}%`)
    .style("width", (d) => `${(Math.abs(d.net ?? 0) / most) * 50}%`)
    .style("background", (d) => side(d.net ?? 0));
}
