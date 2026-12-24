# Prototype decisions: Q2: How extreme did prices get in the 2022 crisis, how much did gas and coal run then, and how long until prices were back to normal?

Built unattended on 2026-12-24 from the block docs in `docs/`. Nobody answered questions: every judgement call is marked **assumed** and listed in section 6. `docs/encoding/q2.md` is still a draft; its own open rows (O1–O10) are carried here as assumed.

## 1. Domain situation

**Read-back.** Lena, a journalist on the Bundesnetzagentur web team, is at their desk writing the "cleaner and more secure?" article under a deadline, and needs figures with dates that they can quote and a chart readers will trust. The real need behind Q2 is to state exactly when the 2022 crisis peaked and how quickly the market recovered. The page must let them say: the price peaked at €699/MWh on 26 August 2022; in January–August 2022 coal ran at 443 GWh a day against 366 in the same months of 2021, gas at 136 against 168; prices were back to normal from January 2023, five months after the peak. They read line, area and bar charts and are not a data scientist, so nothing beyond lines, dots and one shaded area. Primary task of this page: **locate** the **extreme** of the day-ahead price and the **recovery point**, then **compare** coal and gas **trends and levels** before and during the crisis.

| # | Decision | Source |
|---|---|---|
| P1 | One page for Q2 alone; all five questions get a page | user |
| P2 | Persona Lena, desk study, chart literacy as above; no real named person was given | assumed |
| P3 | Tone: factual fact-check support; names, values and dates only, no sentence on the page | doc |
| P4 | Source line `Source: SMARD`; title `Power price, coal and gas` | doc |

## 2. Data abstraction

| # | Decision | Source |
|---|---|---|
| P5 | 1826 daily rows, 1 Jan 2021 – 31 Dec 2025, 60 months, no gaps | data |
| P6 | Price is `price_Germany/Luxembourg`; the neighbours' average is left out | doc |
| P7 | Coal is lignite plus hard coal as one series; gas is `gen_Fossil gas` | assumed |
| P8 | Generation reads in GWh/day (mean of the daily values), price in €/MWh | doc |
| P9 | Normal area: 10th and 90th percentile of all loaded daily prices, €47–225/MWh today (check numbers in `src/model/q2.test.ts`) | doc |
| P10 | Back to normal: first month after the peak month that starts 3 months in a row with a monthly mean inside the area; Jan 2023 (€118/MWh) today. The date shown is the first of the 3 months | assumed |
| P11 | "Peak month" is the month of the highest daily price; recovery and the before window count from it | assumed |
| P12 | Before window: walking back from the peak month, the first run of 3 or more months at or below the median daily price (€93), at most its last 12 months. Then window: the same calendar months moved into the peak's year. Today Jan–Aug 2021 and Jan–Aug 2022 | assumed |
| P13 | Window means are means of the daily values. No window, no segments, labels or legend entry. A window counts as loaded only when every day of every month is there | assumed |
| P14 | Months from peak to recovery are counted month to month (Aug 2022 to Jan 2023 is 5) | assumed |
| P15 | A missing price or generation value is skipped, never read as zero (none today) | assumed |

Key numbers on today's rows: peak €699/MWh on 26 Aug 2022; monthly price 47–465 €/MWh; recovery Jan 2023, 5 months; coal 366 to 443 GWh/day, gas 168 to 136; monthly coal 161–544, gas 68–275 GWh/day. The window means and the monthly coal and gas means are not yet on the data card (`docs/encoding/q2.md` O3).

**Does the finding hold under other definitions?** Checked in the model's tests. Recovery month: Oct 2022 with a 5th–95th area or a 2-month run; still Jan 2023 with 20th–80th, 25th–75th or a 6-month run. Before window: the 40th and 60th percentile give the same windows; the 25th gives Jan–May (coal 373 to 446, gas 195 to 157), the 75th Jan–Sep (382 to 449, 163 to 129). Direction holds in every case.

## 3. Task abstraction

| # | Decision | Source |
|---|---|---|
| P16 | T2a: locate the extreme of the daily price | doc |
| P17 | T2b: locate the month the monthly mean is back inside the area for 3 months in a row | doc |
| P18 | T2c: compare coal and gas through the crisis against before, on matched months (Jan–Aug against Jan–Aug), not calendar 2022 against 2021, because 2021 already holds the price rise | assumed |
| P19 | Q2 is a secondary question; nothing beyond these three tasks is drawn | doc |

## 4. The visualization

Two line charts stacked on one time axis (dashboard atlas: Stacked strata). The price carries "how extreme" and "how long"; coal and gas beneath add "how much did they run then" at the same dates.

| # | Decision | Source |
|---|---|---|
| P20 | Upper chart `Day-ahead price` in €/MWh: daily line (thin grey), monthly mean (strong ink) at mid-month, the 10th–90th percentile as a shaded area | doc |
| P21 | Peak dot labelled with value and date; recovery dot labelled `Back to normal` with its month; both placed clear of the lines where room exists, with a leader when set away | doc |
| P22 | Lower chart `Coal and gas generation` in GWh/day from zero: monthly lines thin, one strong mean segment per fuel over each window, the crisis-year means labelled | doc |
| P23 | Shared x-axis over all loaded dates, a gridline per quarter, year names once under the lower chart, no month names | doc |
| P24 | Price axis holds zero and the whole area, rounded out in steps of 100 (−100 to 700 today) | assumed |
| P25 | No zoom, no controls, no click: everything the tasks need is drawn | doc |
| P26 | Crosshair across both charts with one small table per chart; arrow keys move a day, Shift a month, Home and End jump, Esc clears. The kit has one tooltip box and no crosshair, so both are page code in the kit's tooltip style; the tables sit at the top of each plot | assumed |
| P27 | Table headings `Date` and `Period`; the window row appears only over a window | assumed |
| P28 | Label hovers as headed tables (`10th`, `90th`; `Months after peak month`, `Months in range`; `Median day price`, `Before window`), not `name: value` strings | assumed |
| P29 | Each chart's legend sits in its heading, so the two `Monthly average` entries are told apart by their chart. The kit draws one page legend; its entries are moved into the two headings by page code | assumed |
| P30 | The last entry of a group stays on: price (Daily, Monthly average), fuels (Coal, Gas), lower grain (Monthly average, Jan–Aug average). The kit only keeps the last of all entries on; page code adds the rest | assumed |
| P31 | Legend line keys show line weight (thin, strong, bar) at full strength, by a page style on the kit's keys | assumed |
| P32 | Daily off: price axis rescales and the peak label moves to the highest monthly mean. Monthly off: the recovery dot goes. A fuel off: the generation axis rescales from zero. Window off: segments and labels go | doc |
| P33 | Colours: grey day, ink month and dots, `--band` area, coal brown, gas grey-blue from `shared.ts` | assumed |
| P34 | Monthly coal and gas lines are thin but at full strength, not lightened, so gas keeps 3:1 against white | assumed |
| P35 | The exact peak date is the one labelled day; other days are read by crosshair, without zoom | assumed |
| P36 | "10th–90th percentile" is read at a glance by this persona, with its two values on hover | assumed |

**Principles:** Expressiveness and effectiveness: price, coal and gas are positions on a common scale, hue only tells the two fuels apart; Juxtapose: two units get two frames on one time key, never a second y-axis; Superimpose: day and month, month and window mean share a scale, separated by line weight; Gestalt enclosure and similarity: the shaded area reads as "normal", the same hue is the same fuel at both grains; Pop-out: the peak and recovery are the only dots; Eyes beat memory: one crosshair carries a date from price to generation.

**Upstream-fit**

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain: the question and its real need | yes | Peak day, coal and gas levels and recovery month each sit on a mark. Caveat: the "normal" area includes the crisis years and is wide (Jan 2023 at €118 is over twice early 2021) |
| Persona: readable in their moment of use | yes (persona assumed, P2) | Lines, two dots and one area; values and dates printed for quoting; fits a 1000 × 620 window |
| Task: the right action on the right target | yes | Locate peak and recovery, compare coal and gas on matched months (P18) |
| Data: attribute types, real counts, aggregate integrity | yes, with one gap | All figures computed by tested functions from the 1826 rows; coal and gas window means are not on the data card |

**Known weakness.** The 3-months-in-a-row rule is not visible: Oct and Nov 2022 are also inside the area, and the reader has to see December leave it. The recovery dot's hover states the rule. The "5 months" is only in that hover.

## 5. Build

| # | Decision | Source |
|---|---|---|
| P37 | D3 7 and the project page kit, TypeScript, built with Vite into one self-contained `index.html` | doc |
| P38 | Model in `src/model/q2.ts` (pure, one file), data seam `src/data.ts`, views in `src/charts/`, legend placement in `src/legends.ts`, page styles in `src/q2.css` | assumed |
| P39 | Layout rows 1.5 to 1 as the encoding doc gives them; the line charts are not banked to 45° | assumed |
| P40 | Gridlines stay quarterly down to a window of about 720 px; narrower, the kit thins them to one per year. Accepted for a desk page | assumed |

- **Build:** from `prototypes/`, `Q=q2-prices npx vite build && mv q2-prices/dist/q2-prices/app.html q2-prices/index.html && rm -r q2-prices/dist`.
- **Tests:** `node --test q2-prices/src/model/q2.test.ts`, 13 pass: counts, area, median, peak, recovery, windows, monthly ranges, axis domains with series off, the alternative definitions above, and edge cases (two-month stay, short run, missing window, empty price).
- **Size:** about 1,900 points per chart at most, under the SVG mark budget; no reduction needed.
- **Checked on screenshots** at 1000 × 620, 1280 × 720, 1440 × 860, 700 px wide and `?thumb`: default; legend entries off; a click on the recovery dot (changes nothing, as designed); crosshair and label hovers. The "axis dragged" state does not apply, since no axis rescales by hand.
- **Changed data:** values rotated and shuffled against their dates through the data seam (then restored). Peak, recovery, area, labels and windows moved with the rows; a window crossing a year named itself `Nov–Jun`, and with no before window the segments and their entry were absent. In the shuffled case, with no clear space in the area, its name sits over the lines.
- **Live-page probe:** 101 of 102 checks pass. The one failure ("marks travel" when the lower Monthly average goes off) is a false alarm: the two lines are removed because they were switched off, and the segments do travel to the new scale. Its one lead, gridlines at 1.3:1, is the kit's gridline colour.
- **Cold glance:** not run by the builder; the caller runs it.

**Cold glance (run by the coordinating session):** Passed. The reader answered €699/MWh on 26 Aug 2022, 443 GWh/day coal and 136 GWh/day gas, and back to normal in Jan 2023, each with its mark. Noted: what counts as normal is not spelled out on the page; 2021's window means carry no label; line weight means a different grain in each chart.

## 6. Open

- [ ] P2 persona is assumed
- [ ] P7 lignite and hard coal as one "coal"
- [ ] P10 recovery dated to the first of the 3 months, not the month that confirms it (Mar 2023)
- [ ] P11 peak month taken from the highest day
- [ ] P12 median as the line between before and crisis, and the window rule
- [ ] P13 window means from daily values; full months required
- [ ] P14 "5 months" counted month to month
- [ ] P15 missing values skipped
- [ ] P18 matched months in place of calendar 2022 against 2021
- [ ] P24 price axis range
- [ ] P26 two own tooltip boxes and own crosshair
- [ ] P27 table headings
- [ ] P28 label hovers as headed tables
- [ ] P29 legend entries moved into the chart headings
- [ ] P30 which entries form a group
- [ ] P31 legend keys restyled
- [ ] P33 colours
- [ ] P34 monthly fuel lines not lightened
- [ ] P35 no zoom for dates other than the peak
- [ ] P36 the percentile wording is understood
- [ ] P38 file split
- [ ] P39 no banking
- [ ] P40 yearly gridlines on narrow windows

- [ ] Section 7 (Outcome) was signed off by the agent in the user's place (**assumed**); no person has reacted to this page.

## 7. Outcome

Signed off unattended, **assumed**: nobody has reviewed this page.

**Combination as it stands:** Daily and monthly price with the 10th to 90th percentile area, peak and recovery marked, above monthly coal and gas with matched Jan to Aug means.

**What changed along the way:** After the answer test the calendar-year means (2022 against 2021) became the same months of the peak year and the last year before the rise, because all of 2021 mixes two price regimes.

| Fit | Answer (assumed) |
|---|---|
| Domain | yes: peak, coal and gas, and recovery are all on the page |
| Persona | yes, for the assumed persona: two time-series charts with named marks |
| Task | yes: locate the peak and the recovery, compare coal and gas |
| Data | yes. The data card's price_crisis_window row is out of date and unused; the matched-window means are not on the card |

## 8. Link
