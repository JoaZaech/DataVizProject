# Prototype decisions: Q5: On days with almost no wind and sun, how expensive did power get and how much came from conventional plants or imports, and are we handling these days better in 2025 than 2021?

## 1. Domain situation

Lena, an editorial journalist on the Bundesnetzagentur web team, writes whether Germany's supply is cleaner and more secure in 2025 than before the crisis. Behind Q5 she needs to set what counts as a low day, see which supply made up for the missing wind and sun, quote the worst cases and compare years.

| P | decision | why | instead of | source |
|---|---|---|---|---|
| P1 | Build for Lena, a journalist at a desk | Persona: the domain doc's | a specialist tool. Persona: assumes statistics | assumed |

## 2. Data abstraction

One row per day, 2021–2025, 1826 rows. Model: `src/model/q5.ts`.

| P | decision | why | instead of | source |
|---|---|---|---|---|
| P2 | Wind and solar each as a share of grid load, each with a threshold the reader moves, and a rule: both, wind, solar | Task: the reader owns the definition | one combined p10 cut. Task: cannot separate low wind from low sun | user |
| P3 | Start at wind ≤ 12 %, solar ≤ 5 %, both (73 days) | Persona: a usable first view, about the lowest quarter of each | the old p10 of the sum. Data: no longer the same quantity | assumed |
| P4 | A low day is compared with days within ±45 days that are not low, at least 5 | Data integrity: season and year stay alike | all other days. Data integrity: compares winter with summer | assumed |

## 3. Task abstraction

| P | decision | why | instead of | source |
|---|---|---|---|---|
| P5 | Added: compare each source on low days with the days around, then browse a month | Task: “what replaced it” | price, conventional and imports only. Task: hides gas against coal | user |

## 4. The visualization

| P | decision | why | instead of | source |
|---|---|---|---|---|
| P6 | Overview then drill-down, two states of one page | Overview first: then details on demand | everything in one view. Clutter: five charts and a day chart do not fit | user |
| P7 | No average bars or lines over dots | Occlusion: they hid the days they summarised | year-average segments. Occlusion | user |
| P8 | Thresholds are two sliders in the header, with the rule in words beside the title; no dot map | Simplicity: the calendar already shows which days a threshold takes | a wind × solar dot map with lines to drag. Clutter: 1826 points | user |
| P9 | Gap bars: one diverging stacked bar for all years and each year (less left of zero, more right), price beside it; details in the hover | Effectiveness: loss and replacement in one mark on one scale | a source × year table. Clutter: about 80 figures | user |
| P10 | Month list: month, low days, peak price, in time order; a row opens that month | Familiarity: month and year read at once | spells as date ranges ordered by price. Clutter: dates jumped around | user |
| P11 | Calendar: a stripe per day, a row per year | Overview: season and year of low days | time series of shares. Occlusion: two series on 1826 days | assumed |
| P12 | Drill-down: the month (and 3 days either side) as stacked area by source with demand as a line, low days marked above the plot | Familiarity: the share page’s chart | a spell ± 10 days. Consistency: did not match the month list | user |
| P13 | Day card: this day and change against usual; follows the pointer | Precision: figures to quote | a third column for the usual level. Clutter | assumed |
| P14 | A year’s bar narrows the month list and calendar to that year | Task: compare years, then drill | a year control. Simplicity: one more control | assumed |
| P17 | Six source groups everywhere: wind, solar, other, coal, gas, net imports | Simplicity: nuclear, biomass and hydro barely change on low days | eight series. Clutter | assumed |
| P18 | A fixed readout under the bars for the pointed or chosen year: GWh a day in two columns, price in a third | Occlusion: covers nothing; units stay apart | a floating hover box. Occlusion: hid the bars and mixed GWh with € | user |
| P19 | Each threshold slider is one unit: a label with the share of days, a histogram of all days (counted part dark), and a typical summer and winter day marked on its scale | Visibility: a bare percentage gave nothing to choose by | the number alone. Recognition: no sense of what is low | user |
| P20 | “What moves together”: lower half of a correlation matrix, years selectable, on each day’s change against ±15 days | Expressiveness: diverging colour and number; season and price level removed | raw correlations or scatter plots. Data integrity: season makes false links; clutter | user |
| P21 | Low days are coloured by price; sliders and buttons take colour, not black | Effectiveness: the colour now says how dear the day was | black marks. Aesthetics: heavy and empty of meaning | user |
| P22 | Readouts put the unit after the number (“54 €/MWh”, “16.0 % of demand”) | Consistency | unit in front or in the label | user |
| P23 | Titles and buttons are plain names (“Supply change”, “Correlation”, “Months”, “Calendar”); no explanatory sentences on the page; what the figures are measured against is in the footer | Simplicity: less to read, and nothing tied to what today’s data says | question-like titles, a sentence under the matrix. Clutter | user |

## 5. Build

| P | decision | why | instead of | source |
|---|---|---|---|---|
| P15 | D3 and the page kit, one self-contained `index.html`; charts in `src/charts/` | Consistency with the other pages | a second stack | assumed |
| P16 | The page has its own threshold sliders, sort buttons and gap bars, which `build.py` warns about | Task: the kit offers one threshold only and no such chart | stretching the kit’s single limit. Task: two thresholds are needed | assumed |

**Checks run**
- `node --test q5-lulls/src/model/q5.test.ts`: 5 of 5 pass.
- Browser at 1440×860: readout on hover and leave, threshold by arrow key, header reset, year bar, month drill-down, Esc, rule switch; no console errors. Looked at once at 1100×700.
- Not checked: narrow screens, screen reader, hover on every mark.
- `gestures.json` and `benchmark/` belong to the earlier design and no longer apply.

## 6. Open

- [ ] P3 start values
- [ ] P4 comparison window
- [ ] P9 gap bars
- [ ] P17 six source groups
- [ ] P20 matrix window (±15 days, all days)
- [ ] P21 price colour scale
- [ ] P11 calendar
- [ ] P13 day card
- [ ] P14 year bar as filter

## 7. Outcome

Not settled: waiting for the user's reaction to the redesign of 2026-12-24.

**Tried and dropped:** dot panels with year-average segments and a two-per-year episode table (bars over dots confused); then a source × year table of figures with its demand and balance rows, corner counts on the map and two-line spell rows (user: still overwhelming; layout, plots and drill-down liked). Then the dot map, spell date ranges and floating hover boxes (user: the points add nothing, the dates and labels obscure).

## 8. Link

No link page.
