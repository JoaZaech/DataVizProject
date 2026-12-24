# Application decisions: Germany's electricity supply

The record for the app in `app/germany-power-v2/`, which combines the five question pages (Q1–Q5) into one application. `app/germany-power/` is the earlier tabbed app, left unchanged with its own record. The other block docs are in `docs/` (an older layout: the suite now writes to `docs/visualization/`).

Sources: **doc** (block docs or prototype records), **data**, **user**, **assumed** (checklist in section 8).

## 0. Purpose

**Goal:** Lena works through five claims and decides whether Germany's electricity was cleaner and more secure in 2025 than before the crisis, and leaves with figures she can put in the article.

| # | Decision | Source |
|---|---|---|
| A1 | One application for the article "Is Germany's electricity supply cleaner and more secure in 2025 than before the energy crisis?" | doc |
| A2 | Persona: Lena, editorial journalist on the Bundesnetzagentur web team (a course scenario, not a real person). | doc |
| A3 | Rework of the tabbed app, which the user found isolated: tabs did not feel related. Each chart stays whole on its own page. | user |
| A4 | Kind: analytical. Panels are fixed: no dragging or resizing. | user (grilling Q5) |
| A5 | Stack: React 19, TypeScript, Vite, D3 7, react-grid-layout, Tailwind 4, shadcn; one `dist/index.html`. | user, doc |

### What Lena works in

Looked at on 2026-12-24.

| Looked at | Why this one | What it does |
|---|---|---|
| [SMARD, market data visuals](https://www.smard.de/home/marktdaten) | her named data source | menu by topic; area, date range and resolution above the chart; "show table" and download/share beside them; a time slider under the chart; legend entries switch series |
| [SMARD, "Evaluation of last year"](https://www.smard.de/page/en/topic-article/5892/215704/evaluation-of-last-year) | a published example of what she writes | each section states a figure against the previous year, shows a chart with "show table", then gives a dated example |
| [SMARD, data download](https://www.smard.de/en/downloadcenter/download-market-data) | how data leaves her tool | pick category, area, dates and resolution, get a file |
| [Energy-Charts](https://www.energy-charts.info/) | neighbour, cited widely | topic menu; one large chart a page; a side panel with interval, year and previous/next |
| [Open Electricity](https://explore.openelectricity.org.au/) | neighbour | one toolbar row with range buttons, download and share; a summary table that follows the selection |

Not seen: Electricity Maps and gridstatus.io block automated browsers; Agora's Agorameter asks for cookie consent first.

| # | Convention | Taken? |
|---|---|---|
| A52 | A menu down the side, grouped | yes, grouped by the article's two claims, not by data topic |
| A53 | One period control in the same place, with previous and next | yes |
| A54 | Download the data behind the view | yes, a CSV of the chosen period's days |
| A55 | State a figure with its comparison and date, credit the source | yes: pinned figures copy with period, difference to 2021 and "Bundesnetzagentur \| SMARD.de". 2021, not the previous year, because the question is about before the crisis |
| A56 | A table behind every chart | no, left for later: the CSV covers checking a number |
| A57 | Free choice of area and resolution | no: the data is daily and Germany only |

## Grilling

One round, before any code. The user answered "agree to all".

| # | Question | Recommended and accepted |
|---|---|---|
| G1 | Should she be able to collect findings? | Yes: a pin button on key figures and a Findings page that copies as text |
| G2 | Group the menu under "Cleaner" and "Secure", in the order Q1, Q3, Q2, Q4, Q5? | Yes |
| G3 | Should a picked year, month or day stay when she changes page? | Yes, shown in the same place; Nuclear exit ignores it (fixed windows) |
| G4 | Keep the overview as the start page, with scales on its charts? | Yes |
| G5 | Fix the panels in place? | Yes |
| G6 | No split view; "open this month in Trade" links instead? | Yes |

## 1. Flows

| # | Step | Source |
|---|---|---|
| A6 | She is assigned the article and opens the app at her desk. | assumed |
| A7 | **Overview:** one figure and course per question; she picks the claim to check. | user |
| A8 | **Renewables, then Nuclear exit** ("cleaner?"): share and the months over 50 %; change by source around the shutdown. She pins what she will quote. | doc, user (grouping) |
| A9 | **Prices, Trade, Low-wind days** ("secure?"): the crisis and what moved it; the balance and partners; the days without wind or sun. A month picked on one page is the month on the next. | doc, user |
| A10 | **Findings:** she copies the pinned sentences into her draft, and downloads the days behind a figure to check it. | user (G1), assumed (CSV) |

## 2. Workspace

| Menu group | Page | Content |
|---|---|---|
| | Overview | one figure and chart per question |
| Cleaner | Renewables (Q1) | chart and detail card, unchanged |
| Cleaner | Nuclear exit (Q3) | before and after, by source and country, unchanged |
| Secure | Prices (Q2) | price, causes, five small charts, unchanged |
| Secure | Trade (Q4) | "Balance" and "What went with it", unchanged |
| Secure | Low-wind days (Q5) | thresholds, supply change, months, calendar, unchanged |
| | Findings | pinned figures, copyable as text |

| # | Decision | Source |
|---|---|---|
| A13 | Frame: side menu, then the same two rows on every page. Title row: the picked month or day, pin, download, years with previous/next, greyed where they do not apply. Page row: that page's settings left, legend right. The large app title, "Reset layout" and "Copy link" are gone. | user |
| A14 | Each menu entry shows its headline figure for the period, so a pick on one page is visible for all. "Overview" says which period the figures are for. | assumed |
| A15 | **Context:** one period (`year`, `month`, `months`, `day`). A finer pick sets the coarser ones; choosing a year drops the finer ones (`src/metrics/period.ts`). | user (G3) |
| A16 | With "All years", charts show everything and the figures are 2025's. | assumed |
| A17 | Overview charts carry a value scale and years. | user (G4) |
| A18 | Links across: Prices to Trade with the month, Low-wind day to Prices. | doc |
| A19 | State stays in the address, so Back works. | assumed |
| A20 | Colours from `docs/colors.md`, one hue per source. | doc |

## 3. KPIs and drill-down

| # | KPI (Overview) | Formula | Comparison |
|---|---|---|---|
| A22 | Renewable share of a year | Σ renewables ÷ Σ all generation; pumped storage counts as renewable | points against 2021 |
| A23 | Average day-ahead price of a year | mean of the daily DE/LU price | € against 2021 |
| A24 | Nuclear exit: change in net imports | daily mean 16 Apr 2023 – 15 Apr 2024 minus the 12 months before | fixed window |
| A25 | Net balance of a year | Σ net export, TWh, positive = export | against 2021 |
| A26 | Low-wind, low-sun days in a year | days under the reader's wind and sun thresholds (start 12 % and 5 % of grid load) | against 2021 |

| # | Decision | Source |
|---|---|---|
| A27 | Five headline figures, one per question, although the guideline is at most four. | user |
| A28 | With no year chosen the Overview shows 2025; with 2021 chosen no difference is shown. | assumed |
| A29 | Granularity: Renewables steps day (≤ 92 days shown), week (≤ 550 days), month. Trade's detail steps day (≤ 3 months), week (≤ 6), month. Nuclear: month, week or day by switch, default week. Prices: months, then days of a chosen month. | doc |
| A30 | Shares are sum ÷ sum, never a mean of shares. Unlike spans of days are compared as daily means; yearly trade as totals in TWh. | doc |


The same figures appear in the menu, the overview and pinned findings, computed once in `src/figures.ts`, now for any period: a month or day is compared with the same days of 2021.

## 4. Surfaces and screens

| # | Decision | Source |
|---|---|---|
| A31 | Full-screen application only; no cards, alerts or embeds. Designed at 1440 × 900; the 12-column grid holds from 1000 px beside the menu. The menu is shadcn's Sidebar: it collapses with the button by the page title, and under 768 px it is a drawer. | assumed |

## 5. Build

| # | Decision | Source |
|---|---|---|
| A37 | Build, not buy: the movable thresholds, the price breakdown and the low-day rule are not standard dashboard parts. A tool such as Evidence or Metabase would cover only the trade rankings and yearly columns. | assumed |
| A38 | Data seam: `src/data.ts`. `loadCsv()` returns the bundled CSV; `parse()` makes every tab's rows. To read live data, replace `loadCsv()` only. | doc |
| A39 | A new year of data is **not** picked up by itself: `PERIOD` and `YEARS` in `src/colors.ts` are fixed to 2021–2025, and the comparison windows (Jan–Aug 2021 prices, the two nuclear years, 2021–22 trade) are study definitions in `src/metrics/`. | data |
| A40 | Each metric is defined once in `src/metrics/`, moved unchanged from the prototypes, with their 43 tests; `src/metrics/period.ts` adds 4 (`npm test`). | doc |
| A41 | D3 computes scales and paths, React renders. The range strip on Renewables is D3's brush. | doc |
| A42 | States: loading and load error with retry; "no low days" and "no month above the line" when a filter empties. Stale data is shown by the "data to …" date. No access-denied state: the data is public and there is no login. | assumed |
| A43 | Rows: 1,826 days. Largest view about 4,700 SVG elements (nuclear exit by day), under the 10,000 budget for SVG. First chart in under 0.3 s from disk on the development Mac. | data |
| A44 | Changed against the prototypes: rebuilt as React components; Trade's two panels with a finding in the title are now "Electricity used and made" and "Made in Germany, by source" (the shared-encoding rule: no findings in titles); legends are switches; narrow-screen month labels are thinned. | doc, assumed |

Known: `npm run lint` reports React warnings (refs read during render, state set in an effect, mixed exports). No errors, not cleaned up.

## 6. Action

| # | Decision | Source |
|---|---|---|
| A45 | What leaves the app: the pinned sentences (clipboard) and the CSV of the chosen period. Nothing is written to any system. | user (G1), assumed |
| A46 | Pinned figures are kept in this browser only. | assumed |

## 7. Deploy and instrument

| # | Decision | Source |
|---|---|---|
| A48 | Deploy `dist/index.html` to a static host the web team has. Not deployed. | assumed |
| A49 | Credit "Bundesnetzagentur \| SMARD.de" (menu, copied text, CSV). SMARD states CC BY 4.0 for its market data visuals; confirm before publishing. | assumed |
| A50 | Usage events, not built: `viz_opened`, `viz_filtered`, `viz_drilled`, `viz_action_taken` (pin, copy, download). | assumed |
| A51 | Success: how many of the five claims are published with a figure from the app. Target 5. | assumed |

## 8. Open

- [ ] A6, A10: how she actually starts and finishes
- [ ] A14: figures in the menu
- [ ] A16: "All years" shows 2025's figures
- [ ] A31, A46: desktop only; findings stay in one browser
- [ ] A48 to A51: hosting, licence, events, success metric
- [ ] A54, A56: CSV instead of a table per chart
- [ ] The persona is assumed, so the list of her tools is too, beyond SMARD
- [ ] Narrow windows: at 800 px the period control wraps and the crisis label on Prices is cut off
- [ ] Should Renewables list by name the months where wind and solar passed half?
- [ ] None of the Q1–Q5 designs is signed off (Q4 was signed off unattended)

## 9. Feedback

- The tabbed app felt isolated; charts should stay whole, each on its own page, in one application (user, 2026-12-24).
- A first experiment that merged charts onto one screen was rejected (user, 2026-12-24).
- Research what the persona actually works in, and record plans and decisions in the docs (user, 2026-12-24).
- No source or method lines on screen; they are in the README (user, 2026-12-24).
- The two top rows looked like floating buttons: each now sits on a card like the plots (user, 2026-12-24).
- Findings as sentences did not show the findings. Replaced, replacing G1, A10, A45, A46 and every "pin figure" or "copy as text" above: each chart has its own pin; Findings is a board of the pinned charts, each keeping the period and settings it was pinned with, moved and resized by the reader, two to a row by default, kept in this browser. A button in its title opens the chart's page as it was (user, 2026-12-24).

- The pinned charts move together on time: a year, month or zoom picked on one, or in the title bar, narrows the others, while the chart picked on keeps its whole course. A link switch on each takes it out; Nuclear exit keeps its two windows. One chip clears back to the pins as made (user, 2026-12-24).

## 10. Outcome

2026-12-24, after the feedback above: `npm run build` clean, 50 tests pass; pin, move, resize, reload, unpin and open were driven in a headless browser at 1440 × 900 with no errors. Not checked: a real reader; a pinned chart's zoom is not kept.

Built. `npm run build` is clean and `npm test` passes (47 tests). Looked at in a headless browser: all seven pages at 1440 px, Renewables at 1100 px, Prices at 800 px; a month picked on Prices carried into Trade; a pinned figure appeared in Findings; the CSV download had the month's 31 days. Not tried: copying to the clipboard, a screen under 768 px. Not yet reviewed by the user.
