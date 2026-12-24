# Prototype decisions: Q5: On days with almost no wind and sun, how expensive did power get and how much came from conventional plants or imports, and are we handling these days better in 2025 than 2021?

## 1. Domain situation

**Read-back.** Lena, an editorial journalist on the Bundesnetzagentur web team, sits at her desk writing "Is Germany's electricity supply cleaner and more secure in 2025 than before the crisis?" against a deadline. Behind Q5 she needs two things: a few worst lulls she can quote with dates and figures, and a fact-checked verdict on whether the grid copes with such days better than in 2021. The page must let her conclude: price reached €515/MWh on 19 Aug 2022; the dearest cases of 2025 were far below those of late 2021 and 2022; conventional output on low days fell from 1,013 to 797 GWh a day, net imports rose from −1 to 189, the two together barely moved (1,012 to 986); price on such days averaged €143 in 2025 against €138 in 2021. So it is not clearly better: less conventional power, replaced by imports. She reads line, area and bar charts and is not a data scientist, so no box plots, percentile shading or stacked sums that cross zero. Primary task: {locate, then identify} the worst low-wind-low-sun episodes (outliers), then {compare} price, conventional output and net imports on low days between 2021 and 2025.

| # | decision | source |
|---|---|---|
| P1 | Build for Lena (journalist at a desk, not a data scientist). The domain doc marks the persona as a course scenario (its O1) | assumed |
| P2 | One page for Q5 alone, answering it and nothing else (task abstraction D4) | doc |
| P3 | The page shows names, values, units and dates only; no verdict or caption. The question is the browser-tab title | doc |

## 2. Data abstraction

One row per day, 2021-01-01 to 2025-12-31, 1826 rows, read once through `src/data.ts`. Energy is shown in GWh per day (MWh ÷ 1000), price in €/MWh. The model is `src/model/q5.ts`.

Derived, per day: share = (wind onshore + wind offshore + solar) ÷ grid load; conventional = nuclear + lignite + hard coal + gas + other conventional; net imports = − net export; together = conventional + net imports. Per period, over low days only: price and the three supply measures averaged by year. An episode is a run of consecutive low days.

| # | decision | source |
|---|---|---|
| P4 | Low day: share of grid load at or below the 10th percentile of all loaded days (data card D1, D2) | doc |
| P5 | The cut stays at p10 with no control; q5.md reports that the finding holds at p5 and p15 | assumed |
| P6 | Today's cut is 18.9 %, giving 183 low days (63, 34, 25, 26, 35 for 2021 to 2025) in 92 episodes (45 of one day, the longest 10 days) | data |
| P7 | Net imports are net, not gross; below zero means net export | assumed |
| P8 | A day that is not low ends an episode, so a one-day gap splits it | assumed |
| P9 | An episode that crosses New Year counts for the year of its dearest day; two equal peaks are ordered earlier first. No episode in today's file crosses a year | assumed |
| P10 | A missing flow (flagged day 2023-06-17) leaves net imports and the sum empty: no dot in those two panels, `–` in a figure's place, left out of their averages. No low day is affected today | assumed |
| P11 | Conventional on 2024's low days prints as 798: the file gives 797.50. The q5.md table and answer sentence say 797 for 2024 | data |
| P12 | The derived net imports, sum, period averages and episodes are not yet rows of the data card (q5.md says they belong there). They are defined only in the model and its tests; the card was not edited | assumed |

Key numbers on the page, all from tested functions:

| Low days | 2021 | 2022 | 2023 | 2024 | 2025 |
|---|---|---|---|---|---|
| Price Jan–Jun / Jul–Dec, €/MWh | 63 / 220 | 252 / 364 | 163 / 128 | 92 / 163 | 151 / 133 |
| Conventional, GWh/day | 1,013 | 984 | 963 | 798 | 797 |
| Net imports, GWh/day | −1 | 4 | 47 | 181 | 189 |
| Together, GWh/day | 1,012 | 988 | 1,011 | 979 | 986 |

Highest day: €515/MWh on 19 Aug 2022.

## 3. Task abstraction

| # | decision | source |
|---|---|---|
| P13 | T5a: derive the low days, then locate the worst episodes and identify their price, conventional output and net imports (discover; search locate; query identify; target outliers) | doc |
| P14 | T5b: compare price, conventional output and net imports on low days across 2021 to 2025; "better" means lower price and less conventional or import reliance (task abstraction D2) | doc |
| P15 | "Worst" is ranked by the highest daily price in the episode | assumed |

## 4. The visualization

Five parts on a six-column grid: price per low day (main, top left) beside the episode table (top right); conventional, net imports and their sum as three equal dot panels beneath.

| # | decision | source |
|---|---|---|
| P16 | The design in `docs/encoding/q5.md` is built as written except where a row here says otherwise. It is an unattended draft that nobody has confirmed, so rows marked doc that come from it rest on that draft | assumed |
| P17 | Price panel: one dot per low day (date → x, €/MWh → y from zero), year averages as ink segments, each labelled; the dearest day labelled with value and date. It answers "how expensive" and shows the spread and spikes | doc |
| P18 | Price is averaged by year, like the other panels, so 2021 and 2025 can be compared (€138, €143). Instead of half-years, which gave no figure to compare; the cost is that 2021's two price regimes (€63 and €220) now show only in the dots, and a year median reads 93 vs 136 | assumed |
| P19 | Three supply panels on one GWh scale: conventional, net imports, conventional + net imports, each with labelled year averages and a zero line. The third adds whether reliance on the two together fell | doc |
| P20 | Table: the two highest-priced episodes of each year, ten rows by peak price, with Dates, Days, Peak day-ahead price and the average Conventional and Net imports. It adds the dated cases. It leaves out some dearer spells, such as 28–29 Sep 2022 | assumed |
| P21 | All five years are shown, not only 2021 and 2025; ordinary days are not drawn | assumed |
| P22 | Idiom, linked highlighting: pointing at a dot (or walking to it with the arrow keys) lights that day in all four panels and marks its table row if listed; pointing at or focusing a row lights the episode's days; a click or Enter keeps it; a second click or Esc clears. This ties one case to all its figures | doc |
| P23 | While an episode is kept it stays lit; pointing elsewhere adds the pointed day or row, drawn larger so the two can be told apart. Replacing it instead left the chip and row naming days no panel showed | user |
| P24 | A lit dot changes colour alone (ink, opaque, drawn on top), except beside a kept episode, where the pointed one is also larger (P23). The kit's own hover is not used; the page draws its own copy of the lit dots | doc |
| P25 | A click on a dot does nothing and the pointer stays an arrow. The kit would select on click | doc |
| P26 | Hover: a dot gives date, Day-ahead price, Conventional, Net imports, Wind + solar % of grid load; an average segment gives Days; the low-day rule is printed beside the title, not on hover, where nobody found it. The readout goes wherever it hides the fewest dots, highlighted days first. Segment hover works within 4 px of the line, away from any dot, and has no keyboard route | doc |
| P27 | A kept row shows the kit's chip with its dates and a Reset link in the header, a third way to clear beside those in q5.md (the suite's selection rule) | assumed |
| P28 | No controls, legend, KPIs or axis zoom. "Year average" is named once in each panel, with a line key | doc |
| P29 | Colours: Conventional `#6B5B52` and Net imports `#D55E00` (also below zero), price and sum dots grey `#7D7D7D`, averages and lit dots ink `#222222`, table without colour. colors.md is itself an unconfirmed draft | assumed |
| P30 | Panel names, units and formats follow shared-encoding.md: `Day-ahead price` €/MWh, GWh/day, `19 Aug 2022`, `8–17 Dec 2022` | assumed |
| P31 | The supply scale runs −200 to 1,400 GWh/day: the kit rounds the axis outwards (q5.md expected about −130 to 1,300) | assumed |
| P32 | Each average label sits where it hides the fewest dots (above or below its segment, sometimes off centre); the dearest day's label likewise | assumed |

**Principles:** Effectiveness: every compared value is a position on an aligned scale; Expressiveness: hue only for the two named measures, grey where a measure has none; Small multiples: the three supply measures share one scale and read as one set (Gestalt similarity); Proximity: price sits beside the cases quoted from it, the supply that explains them beneath; Coordinated views: one case is the same days seen in every measure; Summary with spread: period averages are drawn over the days they summarise; Weber: a 26 GWh difference on 1,000 is hard to see, so the averages are printed.

**Upstream-fit**

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain: the question and its real need | yes | price, conventional, imports and their sum for 2021 to 2025 each have a mark and a printed average; the worst episodes of every year are dated rows |
| Persona: readable in their moment of use | yes, assumed | dots over years, average lines and a plain table at a desk; every quotable figure is printed or one hover away. Not yet tried on a reader |
| Task: right action on the right target | yes | locate and identify: highest dot, table, linked highlight. Compare: period averages on common scales |
| Data: types, real counts, aggregate integrity | yes | figures reproduced from the file by `q5.test.ts`; price split where a year holds two regimes; 8 to 35 low days behind each average, readable on segment hover |

## 5. Build

| # | decision | source |
|---|---|---|
| P33 | D3 7 and the page kit, TypeScript and Vite, one self-contained `index.html`. Model and formats in `src/model/q5.ts`; data seam `src/data.ts`; `src/charts/dots.ts` draws all four dot panels; `src/charts/episodes.ts` draws the table (the kit has none) | assumed |
| P34 | Grid as in q5.md: six equal columns, rows 1.2 to 1. At 1000×620 the panel headings' bottom margin is narrowed to 4 px so ten rows fit without scrolling and the supply plots keep their height | assumed |
| P35 | Table rows are 18 px high at the smallest page height (620 px) and grow to about 25 px on taller windows. Below 24 px they miss WCAG's target-size minimum | assumed |
| P36 | SVG throughout: 732 dots and 25 segments, far below any limit | data |

**Checks run**
- Model: `node --test q5-lulls/src/model/q5.test.ts` (from `prototypes/`), 8 of 8 pass. `tsc --noEmit` reports nothing in this folder.
- Screenshots looked at: default, dot hover, row hover, row kept, keyboard focus, 1440×900, 420 px wide, `?thumb`. No legend and no zoomable axis, so those two of the four states do not apply.
- Scripted browser check: highlight and clear by hover, click, second click, Esc and Enter; a dot click keeps nothing; tab order title, plots, rows; no panel overflows at 1000×620, 1440×900 or 420 px; no console errors.
- Changed data: values shifted 137 days against their dates with prices lowered by €150, and values shuffled. Every mark and label stayed true, the price axis extended below zero, the table and dearest-day label moved. The data seam was restored.
- Live-page probe (`gestures.json`): 41 of 44 pass. The three failures: (a) "controls moved" on keeping a row is the kit's chip appearing; (b) "target at least 24 px" is the 18 px table row, see P35; (c) "no sentences" on the title hover is the low-day rule, written as q5.md gives it, in name: value form. The one lead, faint gridlines, is intended.
- `build.py` was not run.
- Cold glance: not run by the builder; left to the caller.

**Cold glance (run by the coordinating session):** Passed. The reader answered a peak of €515/MWh, conventional 1,013 to 797 GWh/day, net imports from about 0 to 189, and called the verdict mixed. Noted: the low-day threshold shows only on hover; price is by half-year and supply by year; the episode rule (two per year) is easy to miss. The table headers ran together and were fixed.

## 6. Open

- [ ] P1 persona is a course scenario
- [ ] P5 cut at p10, no control
- [ ] P7 imports are net
- [ ] P8 a one-day gap ends an episode (bridged, there would be 81 episodes, the longest 13 days)
- [ ] P9 which year a New Year episode counts for, and tie order
- [ ] P10 handling of a missing flow
- [ ] P12 add the derived net imports, sum, period averages and episodes to the data card
- [ ] P15 "worst" means highest daily price (by length the first cases would be 8–17 Dec 2022 and 23–28 Jan 2023)
- [ ] P16 the whole q5.md design is unconfirmed
- [ ] P18 price averaged by year (hides 2021's €63 and €220 regimes; a year median says 93 vs 136)
- [ ] P20 two episodes per year
- [ ] P21 all five years, no ordinary days for comparison
- [x] P23 a kept episode stays lit while another day or row is pointed at (user)
- [ ] P27 chip and Reset when a row is kept
- [ ] P29 colours
- [ ] P30 names and formats
- [ ] P31 supply scale −200 to 1,400
- [ ] P32 label placement
- [ ] P33 code layout: one dot-panel module for four panels, own table and highlight
- [ ] P34 narrowed heading margin
- [ ] P35 18 px table rows at the smallest height

Seen on the screenshots, for the user to judge:
- Lit dots are easy to find in the price panel but faint in the Conventional panel (ink on brown-grey, 2.5:1) and for single days generally. q5.md asks for colour alone (P24); a ring would be the change.
- The three supply panels use little of their height for the differences between years, because one scale has to hold zero and 1,270. The printed averages carry the comparison.
- `docs/encoding/q5.md` states 797 GWh for conventional on 2024's low days; the file gives 798 (P11).

- [ ] Section 7 (Outcome) was signed off by the agent in the user's place (**assumed**); no person has reacted to this page.

## 7. Outcome

Signed off unattended, **assumed**: nobody has reviewed this page.

**Combination as it stands:** Dot panels for price, conventional, net imports and their sum on low days, with a table of the two highest-priced episodes per year.

**What changed along the way:** After the answer test two table columns were cut; after the cold glance the table headers were realigned. After a benchmark trial the user had a kept episode stay lit while another day is pointed at (P23): it dropped out while the chip still named it. Then price went from half-year to year averages, the low-day rule moved into view, and the readout stopped covering dots.

| Fit | Answer (assumed) |
|---|---|
| Domain | yes: price, supply and the 2021 against 2025 comparison are on the page |
| Persona | yes, for the assumed persona: dot strips, averages and a plain table |
| Task | yes: locate the worst episodes, compare 2021 with 2025 |
| Data | yes. Net imports, the sum, period averages and episode fields are not yet rows on the data card |

## 8. Link
