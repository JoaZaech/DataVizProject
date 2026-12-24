# Visual encoding and idioms: Q4: Has Germany turned from an electricity exporter into an importer since 2021, and which neighbours do we buy from / sell to most?

| | |
|---|---|
| **Status** | draft: 8 assumptions, the O rows below; the overview and the second tab’s purpose confirmed by user |
| **Scope** | The primary task of Q4 (T4a + T4b) and its combination; colours are in docs/colors.md, cross-question reading rules in docs/shared-encoding.md |

## T4: summarize the net balance and locate where its sign flips (T4a), then rank the 11 neighbours by gross import and gross export, net alongside (T4b)

From the task abstraction:
- **T4a:** summarize the yearly `net_balance_period` and locate the year its sign flips (exporter → importer). Trend.
- **T4b:** rank the 11 neighbours by `country_gross_import` (buy) and by `country_gross_export` (sell), with `country_net_flow` shown alongside, and identify the top partners. Extremes.

**Dataset type for this task:**
- T4a: **table, time series**. Derivation: group the days by calendar month and sum `flow_Net export`; sum again by calendar year (`net_balance_period`).
- T4b: **table**, one row per neighbour. Derivation: per neighbour and period, sum `(export)` and `(import)`. The flows form a star (every link touches Germany), so the neighbour is the key and there is no topology to draw.
- With $E_c, I_c$ the period sums of neighbour $c$ ($I_c \le 0$ in the file): $\mathrm{gross\ export}_c = E_c$, $\mathrm{gross\ import}_c = -I_c$, $\mathrm{net}_c = E_c + I_c$.
- The 3 null flow values of 2023-06-17 are left out of the sums (data card D5). The month hover leaves that whole day out of its gross sums, so that imports, exports and net agree.

**Counts after derivation:** 60 months, 5 years, 11 neighbours × 3 measures = 33 bars for the selected period. The page draws 98 bars: 5 yearly, 60 monthly and 33 in the lists, with value labels on the yearly and list bars.

| Figure | 2021 | 2022 | 2023 | 2024 | 2025 |
|---|---|---|---|---|---|
| Net balance, TWh | +20.0 | +27.5 | −8.6 | −24.8 | −18.2 |
| Gross export, TWh | 66.4 | 72.7 | 54.9 | 50.1 | 55.2 |
| Gross import, TWh | 46.5 | 45.2 | 63.6 | 74.9 | 73.5 |
| Months with net import, of 12 | 3 | 0 | 7 | 9 | 11 |

The 2023 gross figures in this table include the ten neighbours with values on 2023-06-17, so export minus import is −8.7, not −8.6.

Ranges: monthly net −5.5 to +6.0 TWh. Per neighbour and year: import 0 to 20.8, export 0.1 to 17.1, net −20.0 to +15.4 TWh.

### Attributes and channels

| Rank | Attribute | Type | Role | Levels / range | Channel | Reason |
|---|---|---|---|---|---|---|
| 1 | net balance per year (`net_balance_period`) | quantitative, diverging | value | −24.8 to +27.5 TWh | column length and position from a common zero; above = export, below = import; hue repeats the sign; value label on every column | the task is stated per year; the sign change is the answer to the first half |
| 2 | year | ordinal | key | 5 | horizontal position in the yearly chart; a band of 12 months in the monthly chart | the flip is a place in time |
| 3 | net balance per month | quantitative, diverging | value | −5.5 to +6.0 TWh | as rank 1, without labels | shows what a yearly total hides: 2023 changes sign within the year |
| 4 | month | ordinal (time) | key | 60 | horizontal position, in calendar order | dates the change |
| 5 | gross import per neighbour | quantitative | value | 0–20.8 TWh (year) | length on a common zero baseline | "buy from most" is a ranking by this value |
| 6 | gross export per neighbour | quantitative | value | 0.1–17.1 TWh (year) | length on a common zero baseline | "sell to most" is a ranking by this value |
| 7 | neighbour | categorical | key | 11 | row (vertical region), ordered by the value of its own list | ordering by value carries the rank |
| 8 | net per neighbour | quantitative, diverging | value | −20.0 to +15.4 TWh (year) | signed length from zero; hue by sign | shows which partners Germany is a net buyer from |
| – | direction (export / import) | categorical | — | 2 | spatial region (above/below, separate list) plus hue | the same two hues mean the same direction in every panel |
| – | price, generation, load | — | — | — | not on the overview; on the `Analysis` tab | T4c |

**Mark(s):** one mark in the yearly chart = one calendar year's summed net balance; one in the monthly chart = one month's; one in a list = one neighbour's sum over the selected year. All are line marks (columns, horizontal bars) and aggregates.

**Aggregate integrity:**
- **Pooled over days (month):** unit is the calendar month, summed. Days of both signs sit inside a month (2025 has 265 net-import days of 365).
- **Pooled over months (year):** the direction does not survive in every month. 2023 changes sign twice (net export January to March, net import April to October, net export November and December), so the yearly chart alone would hide both. The monthly chart beside it shows them. 2024 and 2025 are net import in both halves (April–September, and January–March with October–December: 2024 −20.5 and −4.3 TWh; 2025 −12.6 and −5.6 TWh).
- **Pooled over neighbours:** the net-import total does not hold for every neighbour (Poland, Austria, the Czech Republic stay net buyers from Germany). The Net list shows this.
- **Missing day:** `flow_Net export` has no value for 2023-06-17, while the ten neighbours other than France do. The 2023 neighbour lists keep their values (data card D5), so their nets sum to −8.7 against −8.6 on the yearly column; the page totals no list. The month hover, which does sum neighbours, leaves the day out (June 2023: imports 6.2, exports 2.6, net −3.6 TWh).

**Arrangement:**
- Yearly chart: year separates and orders the columns.
- Monthly chart: month separates and orders the columns; year groups them into five bands.
- Lists: neighbour separates the rows; each list is ordered by its own value, largest first (Net: largest net import first). Three keys (neighbour, direction, year) are reduced to one per list by selecting the year and giving each direction its own list.
- **Orientation:** rectilinear. Time runs left to right. In both balance charts export is up. In the Net list export is right; the Imports and Exports lists are unsigned magnitudes and both grow rightward from zero. No radial layout: the task compares magnitudes and does not read a wrap.

**Encoding:**
- Yearly chart: column; net balance → length/position about zero, and a value label; year → x; sign → hue.
- Monthly chart: column; net balance → length/position about zero; month → x; year → band; sign → hue.
- Lists: horizontal bar; gross import, gross export or net → length; neighbour → row ordered by value; direction → list and hue.

**Atlas match:**
- Balance charts (yearly and monthly): **combination**, Column chart over time (change-over-time) + Diverging bar (deviation) on a zero baseline. Scale: "a few dozen periods before columns become hairlines"; 5 columns, and 60 columns over about two thirds of the page width (about 850 px, 14 px each), which holds. Zero baseline: holds.
- Lists: **match**, Ordered bar (ranking) for imports and exports, Diverging bar (deviation) sorted for net. 11 levels, far under the limit; baseline at zero; levels sorted; the absolute values a diverging bar loses are in the two lists beside it.

**Reference marks and layout:** zero line in both balance charts and the Net list. A highlighted area behind the selected year in both balance charts. No other reference marks.

**Effectiveness checklist:**
1. **Rank:** net balance and gross flows sit on position/length on a common scale, the best channel. Passes.
2. **Accuracy:** every compared value is a length from zero; the three lists share one px-per-TWh. The yearly and monthly charts have their own y scales, since one is TWh per year and the other TWh per month. Passes.
3. **Discriminability:** two hues; 11 neighbours are named rows, not colours. Passes.
4. **Separability:** position plus hue only. Passes.
5. **Popout:** the selected year differs from the others by its background alone. Passes.
6. **Grouping:** the two balance charts sit in one row; months group into years by spacing and the year label; each list is its own box. Passes.
7. **Rules of thumb:** planar, one scale per axis, time shown as space, direct labels. Passes.

### Charts considered

Shortlist and widening:
- Target: trend → change-over-time; extremes → ranking, comparison.
- Data: ordered time key + signed value → change-over-time, deviation; 1 categorical key + values → comparison, ranking; from/to pairs → flow; country names → spatial.
- By encoding: rows with main value on length (Column chart over time, Diverging bar, Ordered bar, Paired bar) and on position (Dumbbell, Surplus/deficit line).

| Chart considered | Family | Kept? | Reason (Data, Breaks when, Instead against this task and these counts) |
|---|---|---|---|
| Column chart over time, signed, monthly | change-over-time + deviation | kept | each month is a separate total; shows when within a year the sign changed; 60 columns fit |
| Column chart, yearly, every column labelled | change-over-time + deviation | kept | the balance by year, as the task states it; each yearly figure has its own mark |
| Yearly columns alone (no monthly chart) | change-over-time | dropped | 2023 is one −8.6 column over a year that changes sign twice |
| Monthly columns with yearly figures written under the axis | change-over-time | dropped | no mark shows a yearly total; as KPIs they are 5 against a limit of 4, as values on single points 5 against 2 |
| Yearly columns stacked above monthly, shared time axis | change-over-time | dropped | a third page row; panels would not fit one desk window (estimate, not rendered) |
| Surplus/deficit filled line | deviation | dropped | breaks when crossings are frequent (nine sign changes by month); a line implies a level between periods, these are period totals |
| Stacked diverging columns: export up, import down, net marker | deviation | dropped | T4a asks for the net; gross per month adds two series no part of the question reads. Gross stays in the month hover |
| Ordered bar × 2 (imports, exports) + sorted diverging bar (net) | ranking, deviation | kept | each ranking is read from row order; net alongside |
| Paired (back-to-back) bar with net dot | comparison | dropped | one row order cannot rank both sides: sorted by 2025 imports, the export side reads 0.8, 5.9, 3.6, 0.8, 12.6 … from the top |
| Ranked table with bars, re-sortable | ranking | dropped | one order at a time; the export ranking would wait behind a re-sort click |
| Dumbbell (import, export per row) | comparison | dropped | same single row order; breaks when the two values are close (Netherlands 2024: 7.6 and 7.6) |
| Sankey (neighbours → Germany → neighbours) | flow | dropped | tried on the second tab and removed by the user: it repeats the neighbour lists |
| Flow map | flow, spatial | dropped | magnitude on line width; long links dominate; geography is not asked |
| Choropleth of net balance | spatial | dropped | colour luminance for the value the reader ranks; one measure only; small Luxembourg nearly invisible |

### Composition

Two balance charts over three lists.
- **Main: net balance by year.** Answers "has Germany turned from exporter into importer", one labelled column per year.
- **Net balance by month.** Adds when it happened, and that 2023 changes sign within the year.
- **Imports list.** Adds "who do we buy from most".
- **Exports list.** Adds "who do we sell to most".
- **Net list.** Adds the task's "net alongside": on which neighbours Germany depends after its own sales to them.

Each part passed the mark, channel, fit and literacy checks above. All are bar charts, which the persona reads (line, area, bar).

**Layout archetype:** **own layout**, two rows: the balance (yearly, then monthly) over the partners (three lists). Purpose: explain a dependence and name countries, studied at a desk. Nearest archetypes and why not them: **Focus + companion** has one focus beside one companion, here each row holds several parts; **Stacked strata** needs one shared x-axis, which no two rows have; **KPI band + focus** would put the five yearly figures in a band, over its limit of four and without a mark to compare them on. The yearly chart is first in reading order; the monthly chart is wider only because 60 columns need the width.

### Idioms

**Idioms needed:** select a year (filters the lists), linked hover highlight, month hover.

| Family | Idiom | Decision | Why the task needs it |
|---|---|---|---|
| **Manipulate** | select | a run of months, drawn as a window on the monthly chart (move, stretch, click for one month); a year column or name; `From`/`To`; `All years` | the flip falls inside years, and “since 2021” compares periods |
| **Manipulate** | change (re-sort) | the lists re-sort on a year change with a 300–500 ms row transition; no re-sort control | rows move, so the eye can follow a neighbour between years |
| **Manipulate** | navigate | not needed: 60 columns and 11 rows read at full range | — |
| **Facet** | superimpose or juxtapose | juxtapose: three lists, one per measure | three rankings need three row orders |
| **Facet** | coordinate | one shared selection (months): the balance charts shade it, the lists and `Analysis` follow; linked hover highlight of one neighbour across the three lists | a neighbour sits in a different row in each list |
| **Reduce** | filter | the month selection is the only filter | the ranking is for a period |
| **Reduce** | aggregate on demand | fixed: years and months side by side, the selected year in the lists | both grains are drawn; no granularity switch |
| **Reduce** | embed focus+context (one view) | superimpose layer only: the selected year is shaded in both balance charts | keeps the chosen year in its place among all five |
| **Navigate** | slice / cut / project | not needed: not spatial | — |

**Glance and controls** ([interaction-craft.md](interaction-craft.md)):
- **Default state:** the latest year in the data (2025) is selected. The reader sees the yearly columns turn from above zero to below, each with its figure, the months behind them, and the 2025 rankings.
- **Colours** ([colors.md](../colors.md)): `Exports` navy, `Imports` orange; in the balance charts and the Net list by the sign of the balance; selected year shaded `--band`.
- **Hover line:** month column: `Month` (as `Apr 2023`) · `Imports (TWh)` · `Exports (TWh)` · `Net balance (TWh)`, each in its own cell. Yearly column: no tooltip (the value is printed). List row: no tooltip; the neighbour is highlighted in all three lists. Feedback within 0.1 s.
- **Controls:** `Overview` / `Analysis` tabs; on the overview `From`, `To`, `All years` and the month window.
- **Click:** a yearly column or year label selects the year, a monthly column that month, within 1 s. A run of months is always selected (the latest year on load), shown by the window on the monthly chart and the three list headings, so there is no chip and no cleared state.
- **Legend:** `Exports` · `Imports`, the two direction hues ([colors.md](../colors.md)), in the header. A key only: entries do not switch off (O6).

### Answer, evidence, cut

**Answer sentence:** Yes: Germany was a net exporter in 2021 (+20.0 TWh) and 2022 (+27.5 TWh) and has been a net importer each year since 2023 (−8.6, −24.8, −18.2 TWh), with import months predominating from spring 2023; in 2025 it bought most from France (20.8 TWh), the Netherlands (11.8) and Denmark (11.2), sold most to Austria (12.6), Poland (10.0) and the Czech Republic (9.3), and on balance depended most on France (−20.0).

| Part of the question | Evidence: chart, mark, what it is compared with | Figure read from: axis, hover, value label, or KPI because no mark can carry it |
|---|---|---|
| Was Germany an exporter in 2021? | yearly chart, 2021 and 2022 columns above zero | value labels +20.0 and +27.5 TWh |
| Is it an importer now? | yearly chart, 2023–2025 columns below zero, against 2021–2022 above | value labels −8.6, −24.8, −18.2 TWh |
| Since when? | monthly chart, columns mostly below zero from spring 2023, against mostly above before (May to July 2021 dip below) | x-axis and hover (April 2023, −0.1 TWh, is barely visible) |
| Whom do we buy from most? | Imports list, longest bars | row order and value labels |
| Whom do we sell to most? | Exports list, longest bars | row order and value labels |
| Do we depend on them on balance? | Net list, bars on the import side of zero | row order and value labels |

| Removed | Why the question is answered without it | Where it went |
|---|---|---|
| Gross monthly import and export series | the sign and size of the net answer the flip | month hover |
| Yearly figures written under the monthly axis | a figure needs a mark | yearly chart's value labels |
| Marker for the April 2023 nuclear exit | Q4 does not ask why; the mark would suggest a cause | this doc (Q3's subject) |
| 12-month trailing line | the yearly and monthly columns already give the course | gone |
| Gross-import KPI, net-balance KPIs | every figure has a label | gone |
| Selection chip and cleared 2021–2025 state | no clause uses five-year totals; they add exporter years to importer years, and the shaded band already shows the selection | gone |
| Year or interval control | a click on the year does it | gone |

**Budget:** charts 5 (yearly: the flip; monthly: when, and the sign change inside 2023; imports: buy from; exports: sell to; net: dependence) · KPIs 0/4 · mark types per panel 1/2 · meaningful colours 2/6 · reference lines or areas per panel 1/1 (selected year shading; zero line not counted) · values on single points per panel 0/2 (the yearly and list values are on every bar) · controls 0/2 · other strings and fixed ranges 0

**On the page:**
- Title `Electricity trade with neighbours` · unit `TWh`.
- Top left: `Net balance by year`, 5 signed columns, each labelled like `+20.0 TWh`; selected year shaded.
- Top right, wider: `Net balance by month`, 60 signed columns, five year labels on the axis (names only); selected year shaded. Both: `Exports` hue above zero, `Imports` hue below.
- Bottom: `Imports 2025`, `Exports 2025`, `Net balance 2025`, each 11 named rows sorted, every bar labelled in TWh. The year in the three headings follows the selection.
- Legend: `Exports`, `Imports`.
- Source note: `Source: SMARD`.

**Layout:**
- `areas: "legend legend legend" "yearly monthly monthly" "imports exports net"`
- `columns: 1fr 1fr 1.6fr`
- `rows: auto minmax(240px, 1fr) minmax(300px, 1.2fr)`
- No `kpis`; `legend` in the header row, at the right. The balance comes first, years then months; the three lists sit side by side so all rankings are in one window. The Net list is wider because its axis spans both signs. Label fit in the yearly panel is untested; it needs about 330 px.

**Axes:**
- Yearly chart x: year, 2021 to 2025. y: net balance, `TWh per year`, includes zero.
- Monthly chart x: month, January 2021 to December 2025, ticks at years.
- Monthly chart y: net balance, `TWh per month`, includes zero, fixed over all months. Both balance charts name the halves `Net exports` and `Net imports`, with signed negative ticks.
- Lists x: TWh from zero, one px-per-TWh for all three. The domains are fixed to the extremes over all years (imports and exports 0–22, net about −21 to +16), so bars compare across a year change.

### Decision

**Chosen:** labelled yearly columns of the net balance beside signed monthly columns, above three ordered bar lists (imports, exports, net) filtered by clicking a year. The yearly columns give the balance as the task states it, the monthly ones show the sign changing inside 2023, and each list is read top-down for its ranking.

**Weakness:** one neighbour sits in a different row in each of the three lists, so reading France's imports, exports and net together takes a search. The linked hover highlight covers it.

**Contract check** (multi-question projects, filled by step 9 after every question is encoded): aligned with [shared-encoding.md](../shared-encoding.md) (legend and half names now `Exports`, `Imports`, `Net exports`, `Net imports`). Kept as view overrides: `Net balance` positive = export; TWh totals.

## T4c: what differs in the chosen months (second tab, `Analysis`)

Months are chosen on the overview; this tab only shows them. **Usual** = the average day of the same calendar months over all years.

| Part | Chart | What the reader gets |
|---|---|---|
| What covered an average day’s demand | two stacked horizontal bars on one scale, chosen months above usual: German sources, then imports; a line marks demand. Faint ties join each source across the two bars | where the power came from, and which parts grew or shrank |
| From usual to chosen (title is the finding in words) | waterfall of the net balance: usual, one step per source and for demand (`Less coal`, `No nuclear`, `More sun`), `Not in the data`, chosen months | the difference, and how much of it goes with each factor |
| Price of power | paired bars, Germany and neighbours, chosen and usual, with the gap as a sentence | whether Germany was dearer or cheaper than next door |
| Day by day, week by week or month by month | columns of the net balance over columns of wind power, usual wind dashed | whether imports happened when the wind was weak |

**Which factors, from the data** (`factor_link`, data card): wind and demand left after wind and solar move most with net imports; price gap, coal and gas moderately; demand alone and solar hardly. Nuclear has no daily link and still changed the level. The links chose what gets its own chart over time (wind) and are not shown on the page: the user found the column hard to read.

**Where the numbers come from:** every energy figure is the mean day of SMARD’s `gen_*`, grid load and `flow_Net export`, in GWh. `Water + biomass` = hydro, biomass, pumped storage, other renewable. A step = the change in demand, or minus the change in that source. `Not in the data` = the change in net imports minus all the steps.

**Idioms:** hover reads a source in both bars, a step’s two values, or one step of the time columns. No control on this tab. All years have no usual to differ from: one bar, a line saying to choose months, one price pair.

**Not on the page:** no cause sentence, no model-based share (nuclear’s fitted weight ran from 0.6 to 2.0 between years), no correlation figure, no derived series with a technical name.

**Weakness:** `Not in the data` can be large beside the difference (April–December 2023: 27 of 41 GWh a day). The persona’s listed charts are bar, line and area; a waterfall is a bar chart they may not have met (not tested). Narrow segments carry no number; the hover has it.

### Charts considered for T4c

| Chart | Kept? | Reason |
|---|---|---|
| Two stacked bars with a demand line | kept | composition and difference seen at once, labelled in place |
| Waterfall with the unexplained part as its own step | kept | the difference is read step by step and still adds up |
| Table of factors with difference bars and link strength | dropped | user: too much text, terms confusing |
| Model shares of the extra imports | dropped | unstable weights |
| Key figure cards | dropped | user: nothing to compare them with |
| Day-band tables, price lines, stacked generation over time | dropped | user: not understandable |
| Selected period beside a chosen one, Sankey, correlation matrix | dropped | user |

## Decisions

Rows already settled by a confirmed block doc.

| # | About | Question | Answer | Consequence |
|---|---|---|---|---|
| D1 | T4b | Rank neighbours by gross or net? | Gross volume, net shown alongside (task-abstraction D1) | imports and exports lists sorted by gross; a separate Net list |
| D2 | data | Which net balance, and what about the missing day? | Keep the provided `flow_Net export`; leave the 3 null flow values out of flow sums (data card D4, D5) | both balance charts use `flow_Net export` |
| D3 | scope | Own page for Q4? | Yes, all five questions get one (task-abstraction D4) | the page answers Q4 only |
| D4 | design | Are the overview’s charts and layout what is wanted? | Yes (user, 2026-12-24); was O1, O3, O8 | yearly and monthly balance over three lists stay as they were |
| D5 | period | Years only? | No: any run of months, drawn and moved as a window on the overview; years and all years too (user); was O2 | month window on the overview |
| D8 | T4c | Choose a second period, draw a Sankey, or choose months on the tab? | None (user) | one selection, made on the overview |
| D6 | T4c | Can the reader analyse why it imported? | On a second tab `Analysis`, static, showing the months chosen on the overview, visual, with comparison and difference easy to see (user) | tab `Analysis` |
| D7 | charts | Correlation matrix? | No (user) | not built |

## Assumptions

| # | About | Question | Best guess used |
|---|---|---|---|
| O4 | data meaning | Are the `flow_*` values physical flows or commercial trades? The data card does not say | page says `Imports` / `Exports`. If they are physical flows, they include transit, and "buy from" is looser than it sounds. Luxembourg shares Germany's bidding zone yet has flows, which suggests physical (not verified) |
| O5 | neighbours | Show all 11, including Luxembourg (import 0) and Sweden, or group small ones? | all 11, no `Other` |
| O6 | legend | The suite wants legend entries that switch off | a key without switching: hue means direction, and removing a direction would break the net |
| O7 | context | Mark the April 2023 nuclear exit on the monthly chart? | no; it belongs to Q3 and would suggest a cause the data cannot show |
| O9 | T4c baseline | What is a period compared with? | the same calendar months over all years, set by the page |
| O10 | T4c factors | Which factors are shown? | every supply group and demand as a step, so the steps add up; price beside them; wind over time |
| O11 | T4c forms | Two bars, a waterfall, price bars, two column strata? | yes, built for the request for something visual with an easy comparison |
| O12 | T4c grain | Step of the detail | days up to three months, weeks up to two years, else months |

## Upstream-fit

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain: the question and its real need | yes | the flip is on the yearly chart and its months are dateable on the monthly one; the countries that matter are named and ranked both ways, with net dependence |
| Persona: readable in their moment of use | yes (persona **assumed**, domain O1) | bar charts only; a desk page with quotable year figures and country values, no control to learn |
| Task: the primary task, right action on the right target | yes | T4a: yearly balance and the year of the sign flip; T4b: gross rankings with net alongside |
| Data: attribute types, real counts, aggregate integrity | yes, with O4 open | sums recomputed from `data_cleaned.csv`; yearly nets and 2021–2025 gross totals match the data card; 2023's sign changes are shown by month |

## Related

From [task-abstraction.md](../task-abstraction.md), [data-abstraction.md](../data-abstraction.md). Colours in [colors.md](../colors.md); cross-question reading rules in [shared-encoding.md](../shared-encoding.md).
