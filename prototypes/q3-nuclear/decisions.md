# Prototype decisions: Q3: After the last nuclear plants shut in April 2023, what replaced their power: more coal, more renewables, or more imports?

First built unattended, then revised on user feedback: too high level (they want to investigate before against after), and no extra lines on line charts. `docs/encoding/q3.md`, `docs/colors.md` and `docs/shared-encoding.md` are unconfirmed drafts, so a choice resting on one of their assumptions is marked **assumed** here.

## 1. Domain situation

**Read-back.** Lena, editorial journalist on the Bundesnetzagentur web team, sits at her desk before a deadline, writing the article "Is Germany's electricity supply cleaner and more secure?". She has heard the claim that the lost nuclear power came back as coal and imports, and must check it before she prints anything. The page must let her compare the 12 months before and after 15 April 2023 in detail: what changed by source and by country, and how supply ran over time. These are changes at the same time, not proof of what replaced the plants. She reads line, area and bar charts, so nothing beyond those.

| # | Decision | Source |
|---|---|---|
| P1 | Stakeholder S1, the journalist; persona Lena (course scenario, no real person) | assumed |
| P2 | This page answers Q3 only; Q3 is a primary task and gets its own design | doc |
| P3 | Tone: a fact-check. Names and values only; no verdict, no causal wording on the page. The "concurrent, not causal" limit is for the article, not the chart | doc |

## 2. Data abstraction

| # | Decision | Source |
|---|---|---|
| P4 | Windows: 16 Apr 2022 to 15 Apr 2023 and 16 Apr 2023 to 15 Apr 2024 | assumed |
| P5 | Hard split at 15 April 2023 | assumed |
| P6 | Daily mean in GWh/day, one decimal | assumed |
| P7 | Renewables includes pumped storage | doc |
| P8 | Coal and renewables shown as totals **and** split into their parts; other conventional and demand included | user (more detail) |
| P9 | Net imports = minus `flow_Net export`; also per neighbouring country | user (what replaced it) |
| P10 | 2023-06-17 has no net export: left out of net-import and country means | data |

Headline changes (GWh/day): nuclear −81.0, coal −156.7 (lignite −81.0, hard coal −75.7), renewables +85.7 (wind onshore +67.3), gas +33.3, net imports +111.0 (France +58.0, Switzerland +35.0, Austria +18.1), demand −19.2.

## 3. Task abstraction

| # | Decision | Source |
|---|---|---|
| P13 | Compare before against after and investigate it: by source, by country, over time | user |

## 4. The visualization

| # | Decision | Source |
|---|---|---|
| P17 | Supply over time: stacked columns, before beside after, net imports below zero when exporting | assumed |
| P18 | Source list: before, after, change bar; parts indented; nuclear first, then by rise, demand last | assumed |
| P19 | Picked row as two plain lines (grey before, hue after) on one calendar axis; no average or reference overlays | user |
| P20 | Country list, ordered by rise in net imports | assumed |
| P23 | Interval: Month, Week (default), Day | assumed |
| P24 | Click a row or segment to chart it; legend hides a source from the stack; hover pairs the same time of year in both windows | assumed |

## 5. Build

| # | Decision | Source |
|---|---|---|
| P33 | TypeScript, Vite single file, D3, the shared page kit | data |
| P34 | Model in `src/model/q3.ts`, views in `src/charts/`; 6 tests, `node --test q3-nuclear/src/model/q3.test.ts` from `prototypes/` | assumed |
| P36 | The page scrolls below 1100 px of height instead of squeezing four panels | assumed |

**Checks run:** 6 of 6 tests, type check clean, screenshots at 1440 and 1000 px (week, month, day, row click, hover, legend off) with no page errors. Keyboard row selection and phone width not checked. No cold-reader or live-page probe run on this version.

## 6. Open

- [ ] P4 12 months either side, or all days either side?
- [ ] P5 Hard split, or drop the ramp-down weeks?
- [ ] P23 Week as the default interval?

## 7. Outcome

Revised on user feedback; not yet reviewed by the user. Dropped: the change-bars-plus-2021–2025-courses page, with its window-mean segments (too high level; extra lines).

## 8. Link
