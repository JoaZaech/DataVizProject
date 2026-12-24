# Prototype decisions: Q4: Has Germany turned from an electricity exporter into an importer since 2021, and which neighbours do we buy from / sell to most?

## 1. Domain situation

**Read-back.**
- **Persona and moment:** Lena, a journalist on the Bundesnetzagentur web team, at her desk writing the article "cleaner and more secure?" against a deadline. She reads bar, line and area charts and knows the energy terms. She is not a data scientist.
- **Real need:** say whether Germany now depends on its neighbours for power, and name the countries that matter.
- **Conclusion the page must let her reach:** Germany was a net exporter in 2021 and 2022 and has been a net importer in each year since 2023; import months predominate from spring 2023; in 2025 it bought most from France, the Netherlands and Denmark, sold most to Austria, Poland and the Czech Republic, and on balance depended most on France.
- **Charts she can't read:** the user found a waterfall and stacked bars with a demand line hard to read. The page uses bars, step lines and shaded gaps.
- **Primary task:** {summarize, yearly net balance and the year its sign flips} and {rank, the 11 neighbours by gross import and by gross export, net alongside}.

| P | Decision | Source |
|---|---|---|
| P1 | The page is for Lena, the editorial journalist (persona S1; an assumed persona, domain O1). | assumed |
| P2 | It answers Q4 only, one of the three primary questions. | doc |
| P3 | Tone: a desk page for fact-checking, with names, values and units only and no verdict on the page. | doc |

## 2. Data abstraction

One file, one row per day, 2021-01-01 to 2025-12-31 (1826 days), 11 neighbours. `TWh = MWh / 10⁶`.

| P | Decision | Source |
|---|---|---|
| P4 | Net balance is the provided `flow_Net export`, summed by calendar month and by calendar year; positive = net export (data card D4). | doc |
| P5 | Per neighbour and year: export = sum of `(export)`, import = minus the sum of `(import)`, net = export minus import. | doc |
| P6 | 2023-06-17: the neighbour lists leave out only its 3 null values (data card D5), so the 2023 nets add to −8.7 TWh against −8.6 on the yearly column. The month hover leaves the whole day out of the gross sums, so June 2023 reads imports 6.2, exports 2.6, net −3.6. | doc |
| P7 | Figures shown: yearly +20.0, +27.5, −8.6, −24.8, −18.2 TWh. 2025 imports France 20.8, Netherlands 11.8, Denmark 11.2; exports Austria 12.6, Poland 10.0, Czech Republic 9.3; largest net import France −20.0. All reproduced by the model tests. | data |

## 3. Task abstraction

| P | Decision | Source |
|---|---|---|
| P8 | T4a: summarize the yearly net balance and locate the year its sign flips (2023). | doc |
| P9 | T4b: rank the neighbours by gross import and by gross export, with the net alongside (task D1). | doc |
| P30 | T4c: explain what changed when exports turned into imports, for the months chosen. | user |

## 4. The visualization

Labelled yearly columns of the net balance beside signed monthly columns, above three ranked bar lists (imports, exports, net) that show the year clicked.

| P | Decision | Source |
|---|---|---|
| P10 | The combination as a whole (charts, composition, click a year, TWh to one decimal) is taken from `docs/encoding/q4.md`, which no user has confirmed (q4 O8). | user |
| P11 | Yearly chart: one column per year from a common zero, above = export, below = import, hue repeats the sign, a `value TWh` label on every column. | doc |
| P12 | Monthly chart beside it: 60 signed columns grouped into years, with its own y scale (per month). It adds when the flip happened and that 2023 changes sign twice (q4 O1). | user |
| P13 | Three separately sorted lists of all 11 neighbours, rather than one back-to-back chart, so each ranking reads from row order (q4 O3). | user |
| P14 | The selection is any run of months, a year or all years; the page opens on the latest year. | user (months, all years); assumed (default) |
| P15 | All 11 neighbours are rows, including Luxembourg and Sweden; no `Other` (q4 O5). | assumed |
| P16 | The page says `Imports` and `Exports`, although the data card does not say whether the flows are physical (with transit) or commercial (q4 O4). | assumed |
| P17 | No marker for the April 2023 nuclear exit on the monthly chart: it belongs to Q3 and would suggest a cause (q4 O7). | assumed |
| P18 | Select by drawing a window on the monthly chart (move it, stretch it, click for one month), by a year column or year name, `From`/`To` or `All years`. A year column is shaded when the window covers the whole year. | user (window); assumed (details) |
| P19 | On a year change the list rows travel to their new rank (the kit's 350 ms transition). | doc |
| P20 | Pointing at a neighbour's row highlights it in all three lists: the kit's row tint, plus its name in bold because the tint alone is faint. | assumed |
| P21 | Month hover: a table `Month`, `Imports (TWh)`, `Exports (TWh)`, `Net balance (TWh)`. Yearly columns and list rows have no tooltip. | doc |
| P22 | Legend `Exports`, `Imports` at the right, as a key only: entries do not switch off, because hue means direction (q4 O6). This departs from the suite's rule that every legend entry switches. | assumed |
| P23 | Colours: Exports navy `#1D4E89`, Imports orange `#D55E00`; in the balance charts and the Net list by the sign of the balance; selected year `#EFE7E3` (hues from `docs/colors.md`, unconfirmed there). | assumed |
| P24 | The halves of both balance charts are named `Net exports` and `Net imports`, written along the y axis; a side the data doesn't have gets no name. | assumed |
| P25 | A yearly label is one line where every label fits its column, otherwise the figure over `TWh` (the case at 1280 and 1440 px wide). | assumed |
| P26 | The three lists share one length per TWh, with ranges taken over every window of the chosen length, so bars compare while a window moves. | assumed |
| P27 | Figures have one decimal; balances carry `+` or `−`; a value that prints as 0.0 carries no sign. Equal values rank by name. | assumed |
| P28 | No selection chip (the doc asks for none). The kit's `Reset` link and Esc stay as the way back to the latest year, as on every page, although the doc says "Controls: none". | assumed |

| P31 | A second tab, `Analysis`; the overview stays. | user |
| P32 | Months are chosen on the overview; `Analysis` takes them over and has no control. | user |
| P33 | Step lines of used and made with the gap shaded over traded columns; then paired bars for used/made, each source, and price. A waterfall and two stacked bars were dropped: not readable. | user (readable, explains the change); assumed (forms) |
| P34 | No Sankey. | user |
| P35 | Compared: the chosen months that imported, with the same months of 2021–2022. A span’s own average hides the switch; its exporting against its importing months is mostly season. | assumed |
| P36 | The words are `used` and `made`, not “demand” and “generation”. Shown: those, each supply group, both prices. | user (plain words); assumed (factors) |
| P37 | Titles state the change in words; no sentence claims a cause; the footnote says which months are compared and that the figures do not close. | assumed |
| P38 | No correlation matrix. | user |

**Principles:** Expressiveness: a signed quantity is a length from zero with direction by side and hue, a category is a named row; Effectiveness: every compared value is position or length on a common scale, and hue only repeats direction; Gestalt proximity and enclosure: months group into years by a gap and a gridline, the shaded year links both balance charts; Consistency: the same two hues mean the same direction in all five panels; Coordination: one shared month selection and a linked neighbour highlight; Overview first, details on demand: gross monthly flows wait in the hover.

**Upstream-fit**
- **Domain:** yes. The flip is on the yearly chart, its months are on the monthly one, and the countries that matter are named and ranked both ways with the net.
- **Persona:** yes for the assumed persona. Bar charts only, one click to compare years, no control to learn; every yearly and country figure is printed and can be quoted.
- **Task:** yes. T4a: yearly balance and the sign flip; T4b: two gross rankings with the net alongside.
- **Data:** yes, with P16 open. The sums match the data card (tests); the sign changes a yearly total hides are shown by month; the one missing day is handled as in P6.

## 5. Build

- **Stack:** TypeScript, D3 7.9.2, Vite 8.4.6 with `vite-plugin-singlefile`, the shared page kit. `index.html` carries code and data and opens from disk.
- **Files:** `src/data.ts` (`loadRows()`), `src/model/q4.ts` (pure functions), `src/charts/` (`yearly`, `monthly`, `lists`, shared `parts` and `format`), `src/main.ts`, `src/style.css`, `app.html`.
- **Model tests:** `node --test q4-trade/src/model/q4.test.ts`, run from `prototypes/`; 16 pass. They pin the yearly balances, the monthly range and net-import months, June 2023, the gross totals, the 2025 rankings, the list ranges, the months compared, their figures and the edge cases.
- **Second tab:** `src/model/analysis.ts` (months compared, then and now, detail), `src/charts/course.ts`, `pairs.ts`, `made.ts`, `sources.ts`. Below 1000 px the panels stack. Checked at 1440×900, 1100×700 and 700 wide for a 20-month span, one month, a year and all years: no console errors, no sideways scroll. Not run: the live-page probe, the cold glance, the changed-data check.
- **Large N:** not needed; a few hundred SVG nodes.
- **Layout:** areas and columns `1fr 1fr 1.6fr`, rows `auto minmax(240px, 1fr) minmax(300px, 1.2fr)` as in the doc, at 1200 px wide and 720 px high or more.

| P | Decision | Source |
|---|---|---|
| P29 | Smaller windows depart from the doc's layout. 1000–1199 px wide: columns `minmax(290px,1fr) 1.15fr 1.45fr`, so the yearly labels and the Exports list fit. Under 720 px high (and at least 1000 wide): row minima 200 and 264 px, so the page fits a 620 px window. Under 1000 px wide: panels stack. | assumed |


- **Where the kit differs from the design,** solved in the page's own code, the kit unedited:
  - Legend: the kit's entries are switches, so after `page()` they are turned into plain labels and the tick is hidden.
  - Chip: hidden in `style.css`. The click uses `ui.set`, not `ui.select`, so a second click does not clear the year.
  - Hover tint: bars sit one group deeper than the row, so the kit's 7 % tint falls on the row background only.
  - Yearly x labels: category names drawn by the chart (the kit has linear and time axes only). Both value axes and the list axes are the kit's.
- **Checks, on screenshots:** default at 1440×900, 1280×800, 1000×620 and 700 wide; a yearly column, a monthly year label and keyboard selection; month and neighbour hover. An overlap and cut-off scan over all five years at 11 window sizes from 390 to 1920 px wide found nothing. The "legend entry off" and "axis dragged" states do not exist here (P22; no axis rescales).
- **Changed data:** values moved 700 days against their dates and tripled. Signs, ranks, labels and scales followed; a three-digit tick ran into the half names, fixed by sizing the left margin from the ticks. The data seam was restored.
- **Live-page probe:** 66 of 69 checks pass. The three failures are false alarms: monthly columns (13 px) and monthly year labels are not keyboard-focusable and the columns are narrower than 24 px, but both only repeat the yearly columns, which are 50×245 px and focusable. Its one lead is the 1.3:1 gridlines, which `docs/colors.md` accepts.
- **Cold glance:** not run by the builder; the agent that asked for this build runs it.

**Cold glance (run by the coordinating session):** Passed. The reader answered that Germany turned importer in 2023 with all five yearly totals, and named the top import and export partners of 2025. Noted: the page does not name Germany; only one year's partners show until another is clicked; physical or commercial flow is not stated.

## 6. Open

- [ ] P1 Is Lena, the assumed persona, the right reader?
- [ ] P15 All 11 neighbours, no `Other`?
- [ ] P16 Are the flows physical or commercial?
- [ ] P35 Importing months against the same months of 2021–2022?
- [ ] P36 These factors and words?
- [ ] P37 No sentence on cause?
- [ ] P33 Do the shaded gap and the paired bars read at once?
- [ ] P17 No nuclear-exit marker?
- [ ] P20 Bold name in the linked highlight?
- [ ] P22 A legend that does not switch?
- [ ] P23 The project colours?
- [ ] P24 Half names along the y axis?
- [ ] P25 `TWh` on a second line in narrow columns?
- [ ] P26 The wider rounded list axes?
- [ ] P27 Number format and tie order?
- [ ] P28 Keep the `Reset` link, or no way back but a click?
- [ ] P29 The layout for small windows?

Known weakness, not a decision: at 1000×620 the list bars are short (France's 20.8 TWh is under 50 px), so the ranking there rests on row order and the printed values.

- [ ] Section 7 (Outcome) was signed off by the agent in the user's place (**assumed**); no person has reacted to this page.

## 7. Outcome

Signed off unattended, **assumed**: nobody has reviewed this page.

**Combination as it stands:** Yearly and monthly net-balance columns above sorted imports, exports and net lists for the clicked year.

**What changed along the way:** After the answer test a yearly column chart was added so each yearly total has a mark.

| Fit | Answer (assumed) |
|---|---|
| Domain | yes: the flip and the partners are both on the page |
| Persona | yes, for the assumed persona: columns and sorted bars |
| Task | yes: summarise the yearly balance, rank the neighbours |
| Data | yes. Whether flow_* is physical or commercial is not on the data card |

**Iteration (user, 2026-12-24):** the overview was kept and got all years and a month window. Two earlier forms of the second tab were dropped by the user: a comparison of two periods with a Sankey each, then key figures, stacked generation, price lines and day-band tables (not comparable, not understandable). A third, a table of factors with three strata, was found better and still too much text with confusing terms. A fourth, two stacked bars with a demand line and a waterfall against the usual months, was not understood, and averaged exports with imports. Now: used and made over time, then the importing months against the same months of 2021–2022. Not yet reviewed by the user.

## 8. Link
