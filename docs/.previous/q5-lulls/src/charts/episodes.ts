// The table of episodes: one row each, figures as text. Pointing at a row lights its days, a click keeps them.
// The kit has no table, so this is the page's own.
import * as d3 from "d3";
import type { PanelBox, Ui } from "../../../kit/kit";
import { rangeText, wholeText, type Episode } from "../model/q5";

const HEAD = `<thead>
  <tr><th rowspan="2" scope="col">Dates</th><th rowspan="2" scope="col">Days</th><th rowspan="2" scope="col">Peak<br>day-ahead<br>price €/MWh</th><th colspan="2" scope="colgroup" class="group">Average</th></tr>
  <tr><th scope="col">Conventional<br>GWh/day</th><th scope="col">Net imports<br>GWh/day</th></tr>
</thead><tbody></tbody>`;

export function drawEpisodes(box: PanelBox, rows: Episode[], kept: string | null, ui: Ui, hover: (ids: string[] | null) => void) {
  const table = d3.select(box.el).selectAll<HTMLTableElement, null>("table.episodes").data([null])
    .join((enter) => enter.append("table").attr("class", "episodes").html(HEAD));
  const tr = table.select("tbody").selectAll<HTMLTableRowElement, Episode>("tr").data(rows, (d) => d.id).join("tr")
    .attr("tabindex", 0)
    .attr("aria-current", (d) => (d.id === kept ? "true" : null))
    .classed("kept", (d) => d.id === kept)
    .on("pointerenter", (_, d) => hover(d.ids))
    .on("pointerleave", () => hover(null))
    .on("focus", function (_, d) { if ((this as HTMLElement).matches(":focus-visible")) hover(d.ids); })
    .on("blur", () => hover(null))
    .on("click", (_, d) => ui.select(d.id))
    .on("keydown", (e: KeyboardEvent, d) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      ui.select(d.id);
    });
  tr.selectAll("td").data((d) => [rangeText(d.first, d.last), String(d.days), wholeText(d.peak), wholeText(d.conventional), wholeText(d.netImports)])
    .join("td").text((v) => v);
  /** Marks the rows that hold one of these days. */
  return (ids: ReadonlySet<string>) => void tr.classed("lit", (d) => d.ids.some((id) => ids.has(id)));
}
