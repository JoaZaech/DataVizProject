# Prototype decisions: Q3: After the last nuclear plants shut in April 2023, what replaced their power: more coal, more renewables, or more imports?

Built unattended: nobody was asked. `docs/encoding/q3.md`, `docs/colors.md` and `docs/shared-encoding.md` are unconfirmed drafts, so a choice resting on one of their assumptions is marked **assumed** here.

## 1. Domain situation

**Read-back.** Lena, editorial journalist on the Bundesnetzagentur web team, sits at her desk before a deadline, writing the article "Is Germany's electricity supply cleaner and more secure?". She has heard the claim that the lost nuclear power came back as coal and imports, and must check it before she prints anything. The page must let her conclude: over the 12 months after 15 April 2023, against the 12 months before, nuclear was down 81 GWh a day; coal did not rise, it fell by 157; net imports rose most (by 111, from net export to net import), renewables by 86 and gas by 33. These are changes at the same time, not proof of what replaced the plants. She reads line, area and bar charts and is not a data scientist, so anything beyond bars and lines is out. Primary task: {derive the after-minus-before change in daily mean, then compare} {the change across coal, renewables, gas and net imports}.

| # | Decision | Source |
|---|---|---|
| P1 | Stakeholder S1, the journalist; persona Lena (course scenario, no real person) | assumed |
| P2 | This page answers Q3 only; Q3 is a primary task and gets its own design | doc |
| P3 | Tone: a fact-check. Names and values only; no verdict, no causal wording on the page. The "concurrent, not causal" limit is for the article, not the chart | doc |

## 2. Data abstraction

One row per day, 1826 days, 2021-01-01 to 2025-12-31. MWh/day shown as GWh/day.

| Source | Before | After | Change |
|---|---|---|---|
| Nuclear | 81.0 | 0.0 | −81.0 |
| Net imports | −59.6 | 51.4 | +111.0 |
| Renewables | 653.9 | 739.6 | +85.7 |
| Gas | 116.3 | 149.6 | +33.3 |
| Coal | 441.5 | 284.8 | −156.7 |

| # | Decision | Source |
|---|---|---|
| P4 | Windows: 16 Apr 2022 to 15 Apr 2023 (365 days) and 16 Apr 2023 to 15 Apr 2024 (366 days), not the data card's all-days-before against all-days-after | assumed |
| P5 | Hard split at 15 April 2023; ramp-down weeks not dropped | assumed |
| P6 | Unit: daily mean in GWh/day, one decimal, so printed before and after give the printed change | assumed |
| P7 | Renewables = biomass, hydro, wind offshore and onshore, photovoltaics, other renewable and pumped storage | doc |
| P8 | Coal = lignite + hard coal; wind and solar are not split out of renewables | assumed |
| P9 | Net imports = minus `flow_Net export`; positive means import | assumed |
| P10 | 2023-06-17 has no flow value and is left out of the net-import means only | doc |
| P11 | Course: mean per day of each calendar month, 60 months, each placed mid-month | assumed |
| P12 | All five series are read from 12 generation and flow columns through `src/data.ts`; no row count, total or figure is typed into the view | data |

## 3. Task abstraction

| # | Decision | Source |
|---|---|---|
| P13 | Main task: derive the change in daily mean for each candidate, then compare which rose most (T3) | doc |
| P14 | Secondary: see how each source moved over 2021 to 2025, to check that a change starts around the shutdown and what the levels were | assumed |
| P15 | Derived attributes: change per source, monthly mean per source, window means | doc |
| P16 | Rows are nuclear, coal, renewables, gas, net imports. Other conventional (+10) and grid load (−19) are left off | assumed |

## 4. The visualization

One page, two parts on the same five rows: a diverging bar of the change (main), and monthly lines with the two window means (supporting).

| # | Decision | Source |
|---|---|---|
| P17 | Main chart: one horizontal bar per source from a common zero, side = sign, signed value label `value GWh/day` on every bar. Heading `Change: year before/after 15 Apr 2023`, axis `Change, GWh/day` | assumed |
| P18 | Nuclear first, set apart by a wider gap; the four candidates below, ordered by change, largest rise first (order computed from the rows) | assumed |
| P19 | Supporting part: one monthly line per source on the bar's row, with a heavier segment for each window's mean drawn over the zero line. It adds when each source moved and the levels the bar drops | assumed |
| P20 | Same pixels per GWh/day in all five rows: each row's height is proportional to its level span | assumed |
| P21 | Level axes start from zero, rounded outward to 100, then d3 `nice(5)`, which the page kit applies anyway; the model does it first so the row heights match the axes. Today: 0–200, −300–200, 0–1000, 0–300, 0–600, all unchanged by `nice(5)` | assumed |
| P22 | Level gridlines and labels every 200. The kit cannot draw fewer than two ticks, so in a row where it ticks every 100 the odd hundreds are hidden. In a very short row only the end labels stay | assumed |
| P23 | One time axis under the bottom row, Jan 2021 to Dec 2025, year labels; `Apr 2023` marked below it with a small triangle. No shaded windows and no rule through the panels | assumed |
| P24 | Idioms: hover only. No controls, no click, no legend (rows are named), no KPIs | assumed |
| P25 | Bar or value-label hover: `Source`, `Before GWh/day`, `After GWh/day`, `Change GWh/day` | assumed |
| P26 | Row-name hover lists what the row holds (Coal, Renewables, Net imports) as a one-column table under the name. The doc wrote one string (`Coal: lignite, hard coal`); a table keeps each name in its own cell and avoids a comma-joined line | assumed |
| P27 | One crosshair over all rows, one table: month value per source, plus a column per window headed by its dates for every window that holds days of that month. April 2023 lies in both, so it shows both. The top-left cell names the unit | assumed |
| P28 | The crosshair snaps to the middle of the pointed month, where the values sit, with a dot on each line. The table sits beside the crosshair so it does not cover the marks it reads | assumed |
| P29 | Keyboard: each bar row is focusable and shows its table; the course is focusable and the arrow keys step through months | assumed |
| P30 | Hues from `docs/colors.md` through `prototypes/shared.ts`, one per source, repeated on bar, line and segments; net imports stays orange below zero; zero lines `--strong` | assumed |
| P31 | Title `Supply around the nuclear exit`, unit `GWh/day`; course heading `Monthly average` with the same unit beside it, as the name of the level axes | assumed |
| P32 | Source note `Source: SMARD` at the bottom (the kit's `note`), as on the other four pages; the doc's "On the page" line names none | assumed |

**Principles:** Effectiveness: the compared quantity (change) is on aligned length from one baseline, the most accurate channel; Expressiveness: side of zero carries the sign, hue carries the source only; Gestalt proximity and continuity: a row joins one source's bar and history, the wider gap separates what was lost from what moved; Small multiples: five series on one time axis and one pixel scale instead of five crossing lines.

**Upstream-fit**

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain | yes | Coal, renewables and net imports each have a signed, labelled bar beside the nuclear loss; "mainly coal and imports" is checked by the sides of two bars |
| Persona | yes (persona assumed) | Bars and lines only; the figures to quote are printed on the bars |
| Task | yes | The change is derived and compared across sources; nothing on the page claims cause |
| Data | yes, with one departure (P4) | Figures pinned by tests against the doc's table; windows of 365 and 366 days; one missing flow day left out |

## 5. Build

| # | Decision | Source |
|---|---|---|
| P33 | TypeScript, Vite (single-file build), D3 v7, the shared page kit; SVG only. About 300 line vertices, so no large-N strategy | data |
| P34 | Model in `src/model/q3.ts` (pure), parsing in `src/parse.ts`, the data seam in `src/data.ts`, views in `src/charts/`; 11 tests in `src/model/q3.test.ts`, run with `node --test q3-nuclear/src/model/q3.test.ts` from `prototypes/` | assumed |
| P35 | Layout: grid `change course`, columns 1.1fr and 1fr, both panels computing the same five bands from their own height | doc |
| P36 | The whole page stays on one screen: rows scale with the window instead of holding the nuclear band at 48 px by scrolling. The nuclear band is about 47 px at 1440×900, 33 px at 1280×720 and 26 px at 1000×620; the scale stays equal across rows at every size | assumed |
| P37 | Change-axis ticks: one per 55 px at most, so the signed hundreds do not touch at 1000 px wide. Room for the value labels is added in pixels beyond the domain ends | assumed |
| P38 | On a phone-width panel (under about 140 px left for bars) the labels drop `GWh/day`; the axis name and title still carry it | assumed |

**Checks run**

- Tests: 11 of 11 pass. Type check: no error in this folder.
- Screenshots looked at: default at 1000×620 and 1440×900, narrow (420 px), `?thumb`, bar hover, name hover, crosshair (including April 2023), keyboard focus, click on a bar (nothing changes, as designed), drag on an axis (nothing rescales, as designed). The page has no legend and no selection, so "legend off" and "mark selected" do not apply.
- Changed data (values shuffled against their dates, net flow reversed and doubled) through `src/data.ts`, then restored: order, labels and scales followed the data. It showed touching tick labels in a very short row, fixed (P22).
- Live-page probe: 43 of 44 pass. The one failure, "click a bar: target is at least 24 px", is a false alarm for this page: a bar has no click; it is a hover target under 20 px high at 1000×620. Its one lead, gridlines at 1.3:1, is intended in `docs/colors.md`.
- Page kit check (`check_kit` of `build.py`, this folder only): no warning.
- Cold glance: not run here; the coordinator runs it.

**Cold glance (run by the coordinating session):** Passed. The reader answered imports and renewables rose, coal fell, with all five changes and their bars. Noted: +111 can be read as a level and not a swing; the changes are concurrent and do not add up to the nuclear loss; the page does not name Germany.

## 6. Open

- [ ] P1 Is Lena a fair stand-in for the real reader?
- [ ] P4 12 months either side, or all days either side as the data card records (coal −162, net imports +130, renewables +76)?
- [ ] P5 Hard split at 15 April 2023, or drop the ramp-down weeks?
- [ ] P6 GWh/day with one decimal, or TWh per 12 months?
- [ ] P8 One row each for coal and renewables, with no split into parts?
- [ ] P9 Net imports positive here, while Q4 reads net balance positive as export?
- [ ] P11 Monthly means for the course?
- [ ] P14 Is the history a task the reader has, or could the bars stand alone?
- [ ] P16 Leave other conventional and grid load off?
- [ ] P17 Diverging bar of the change as the main chart?
- [ ] P18 Nuclear set apart, candidates ordered by rise?
- [ ] P19 Keep the monthly course beside the bars?
- [ ] P20 Unequal row heights for one common scale: readable for Lena?
- [ ] P21 Level domains as described?
- [ ] P22 Gridlines every 200?
- [ ] P23 Shutdown marked on the time axis only?
- [ ] P24 Hover only, no control and no drill?
- [ ] P25 Bar hover columns as listed?
- [ ] P26 Row contents as a small table instead of one line?
- [ ] P27 One table for all rows, with both windows in April 2023?
- [ ] P28 Crosshair snapping to the month?
- [ ] P29 Keyboard access as described?
- [ ] P30 Are the source hues right?
- [ ] P31 Title and headings as written?
- [ ] P32 `Source: SMARD` note, as on the other pages?
- [ ] P34 Model and test layout?
- [ ] P36 One screen over a 48 px nuclear row on short windows?
- [ ] P37 Fewer change-axis ticks on narrower windows?
- [ ] P38 Labels without unit on phones?

Known weakness, carried from the encoding doc: the bars invite reading as a ledger of substitution, but they are concurrent changes and do not add up to the 81 lost. Whether imports or renewables rose more reverses if 2021 is compared with 2025.

- [ ] Section 7 (Outcome) was signed off by the agent in the user's place (**assumed**); no person has reacted to this page.

## 7. Outcome

Signed off unattended, **assumed**: nobody has reviewed this page.

**Combination as it stands:** Signed change bars (12 months after against 12 months before 15 April 2023) beside the monthly course of the same five rows.

**What changed along the way:** After the answer test the heading and axis name the change, and the course clause compares the same months. The Source: SMARD note was added to match the other pages.

| Fit | Answer (assumed) |
|---|---|
| Domain | yes: which of coal, renewables and imports rose most |
| Persona | yes, for the assumed persona: bars and lines with named rows |
| Task | yes: derive the change per source and compare; no causal claim is drawn |
| Data | yes, with one departure: 12 months either side, not all days either side as the data card's gen_change_nuclear_exit records |

## 8. Link
