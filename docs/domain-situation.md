# Domain situation: Germany's electricity supply since the energy crisis (SMARD 2021–2025)

| | |
|---|---|
| **Status** | draft: 1 open question (the O row below); 4 key definitions confirmed by user |

## 1. Overview

| | |
|---|---|
| **Problem** | Public debate on Germany's energy transition is driven by competing claims — that the nuclear phase-out brought back coal and imports, that Germany now depends on its neighbours for power, that the 2022 crisis made electricity unaffordable. A Bundesnetzagentur journalist must settle these with transparent evidence before publishing a topic article answering: *"Is Germany's electricity supply cleaner and more secure in 2025 than before the energy crisis?"* |
| **Data** | `data_cleaned.csv` — one row per day, 2021-01-01 to 2025-12-31 (1826 days). From SMARD (Strommarktdaten, Bundesnetzagentur). Columns: 12 generation sources (`gen_*`, MWh/day), grid load and residual load (`load_*`), net export plus per-country export/import flows for 11 neighbours (`flow_*`, export positive, import negative), day-ahead wholesale price for the DE/LU bidding zone and the neighbours' average (`price_*`, €/MWh, observed −54 to 699), and a `flow_missing` flag (1 day flagged). |
| **Resources** | SMARD public portal (smard.de) as the source and for method/units; the Bundesnetzagentur itself as domain authority. No other systems supplied. |

**Domain definitions**
- **Renewable:** Biomass + Hydropower + Wind offshore + Wind onshore + Photovoltaics + Other renewable **+ Hydro pumped storage** (user's choice, D1). *Note: SMARD classifies pumped storage as storage, not a primary renewable; counting it here is a deliberate deviation to record in the article's methodology.*
- **Conventional:** Nuclear + Lignite + Hard coal + Fossil gas + Other conventional.
- **Renewable share / "more than half of our power":** renewables ÷ **total generation** (sum of all `gen_*`), per period (D2). A month qualifies for DQ1 when wind + solar alone exceed 50 % of total generation. Exception, only while the reader has unticked a renewable source on the Q1 page (user, 2026-12-24): shown renewables ÷ (shown renewables + conventional), so the two still add to 100 %.
- **Low-wind, low-sun day (Dunkelflaute, DQ5):** **defined by the reader** (user, 2026-12-24). Wind (on+offshore) and solar are each measured **as a share of grid load**, each has its own threshold the reader moves, and the reader chooses which counts: both under, wind under, or solar under. Starting values: wind ≤ 12 %, solar ≤ 5 %, both (assumed; 73 days).
- **Prices "back to normal" (DQ2):** recovered when the monthly-average DE/LU price is back inside the **10th–90th percentile of all loaded daily prices** for **3 months in a row** (D4). The area is a rule applied to the loaded rows, never fixed numbers.
- **Net importer / exporter:** sign of `flow_Net export` summed over the period (positive = net exporter).
- **The price:** `price_Germany/Luxembourg` is the German wholesale price used throughout; `price_∅ DE/LU neighbours` is context only.

## 2. Target users

| # | Who | Role | Knowledge | Context of use |
|---|---|---|---|---|
| S1 | A journalist in the Bundesnetzagentur's communications/editorial team | Primary user (author of the topic article) | Comfortable with energy-market terms (generation mix, wholesale price, imports/exports, nuclear phase-out) and with reading line/area/bar charts; not a data scientist | At their desk, preparing a web topic article; needs to extract trends, exact dates and concrete example periods to quote, and to fact-check public claims before publishing |

**Personas**

| # | Name, role | Day-to-day work | Moment of use | Goal and decision | Today without it | Source |
|---|---|---|---|---|---|---|
| S1 | Lena, editorial journalist on the Bundesnetzagentur web team | Writes public-facing explainer and topic articles on energy-market developments; pulls figures from SMARD and agency reports; works to a publish deadline | Sitting down to write the "cleaner and more secure?" article; needs each claim backed by a dateable figure she can cite and a chart readers will trust | Decide what the article states about each claim (cleaner? recovered? who replaced nuclear? dependent on neighbours? safer on bad days?), and which concrete months/episodes to use as examples | Reads headline SMARD charts and others' summaries; can't easily pin exact peaks, cross-over months, or worst-day episodes from the raw portal | assumed (course scenario; no named real person given) |

## 3. Tasks

| # | Stakeholder | Task |
|---|---|---|
| T1 | S1 | Compare the renewable (and wind+solar) share of generation in 2025 vs 2021 and find the months wind+solar topped half of generation |
| T2 | S1 | Locate the 2022 price peak and the date prices returned to normal, and see how hard gas/coal ran through that period |
| T3 | S1 | Identify what filled the gap after the April 2023 nuclear shutdown — coal, renewables, or imports |
| T4 | S1 | Determine whether Germany flipped from net exporter to net importer, and rank the neighbours it trades most with |
| T5 | S1 | Find the worst low-wind-low-sun episodes and judge whether supply (price, conventional+imports needed) on such days improved from 2021 to 2025 |

## 4. Questions to answer

| # | Question | Real need | Source | Data |
|---|---|---|---|---|
| Q1 | How much of Germany's electricity comes from renewables now vs 2021, and in which months did wind + solar produce more than half of our power? | Verify politicians' claims on renewable share and pick concrete example months for the article | stakeholder (journalist) | available: `gen_*` over full period |
| Q2 | How extreme did prices get in the 2022 crisis, how much did gas and coal run then, and how long until prices were back to normal? | State clearly when the crisis peaked and how quickly the market recovered | stakeholder | available: `price_Germany/Luxembourg`, `gen_Fossil gas`, `gen_Hard coal`, `gen_Lignite` |
| Q3 | After the last nuclear plants shut in April 2023, what replaced their power — more coal, more renewables, or more imports? | Fact-check the claim that nuclear was replaced mainly by coal and imports; report which source actually filled the gap | stakeholder | available: `gen_Nuclear`, coal/gas, renewables, `flow_Net export` around the shutdown |
| Q4 | Has Germany turned from an electricity exporter into an importer since 2021, and which neighbours do we buy from / sell to most? | Explain whether Germany now depends on neighbours and name the countries that matter; for any run of months, analyse what went with the imports: price, generation, demand (user, 2026-12-24) | stakeholder | available: `flow_Net export`, per-country `flow_*`, `gen_*`, `load_grid load`, `price_*`. Cause is not in the data |
| Q5 | On days with almost no wind and sun, how expensive did power get and how much came from conventional plants or imports — and are we handling these days better in 2025 than 2021? | Find the worst episodes as concrete cases and judge whether supply security on such days improved. **Added (user, 2026-12-24):** set what counts as a low day, and see which supply made up for the missing wind and sun | stakeholder | available: wind+PV, `price_*`, every `gen_*`, `load_grid load`, `flow_Net export`. Cause is not in the data |

**Story:** The five questions build the article's spine — is it *cleaner* (Q1), what did the *crisis* cost and how fast did it end (Q2), what did the *nuclear* exit actually change (Q3), are we more *dependent* on neighbours (Q4), and is supply *secure on the worst days* (Q5) — together answering "cleaner and more secure in 2025 than before the crisis?"

## 5. Decisions

| # | About | Question | Answer | Consequence |
|---|---|---|---|---|
| D1 | data / def | Which sources count as renewable? | The 6 renewables **plus Hydro pumped storage** | Renewable total includes pumped storage; flag the deviation from SMARD in the article's method note |
| D2 | Q1 | Share measured against what? | Total generation (not load) | All shares computed as source ÷ Σ`gen_*`; stays wholly inside the dataset, unaffected by net trade. Q1 with a source unticked: shown renewables ÷ (shown renewables + conventional) (user, 2026-12-24) |
| D3 | Q5 | What is a low-wind-low-sun day? | ~~Bottom ~5–10 % percentile of combined wind+PV~~ **Revised (user, 2026-12-24):** the reader defines it, with a movable threshold for wind and for solar | The page recomputes days, spells and the comparison from the thresholds |
| D4 | Q2 | What is "back to normal" for prices? | ~~Jan–Jun 2021 mean ± 1 SD (36.8–73.1 €/MWh)~~ **Revised (user, 2026-12-24):** 3 consecutive monthly averages inside the **10th–90th percentile of all loaded daily prices** | on 2021–2025: €47–225/MWh, first such stay after the peak starts **Jan 2023** (was Feb 2024); the crisis prices count towards the percentiles |
| D6 | Q2 | What should the Q2 page let the journalist do? | **See the crisis range, get an overview of what happened and how bad it was, then drill into detail, using as much of the data as possible; no peak label, no correlation views** (user, 2026-12-24) | Extends Q2 to supply, demand, trade and neighbours; causes are not claimed |
| D7 | Q2 | Is the crisis threshold fixed, and how are causes shown? | **A line the reader moves, with the share of data below it; a live breakdown of the price, imports and their cost, more on money than on GWh** (user, 2026-12-24) | The range follows the line; the breakdown is an estimate |

**Deferred to later blocks:** attribute/dataset typing and derived fields (renewable sum, shares, percentiles, net-flow aggregates) → `viz-data-abstract`; abstract tasks and ranking → `viz-task-abstract`; chart types, marks, colour, interaction, deliverable → `viz-encoding`/later. The `flow_missing` day and any gaps are handled as data quality in `viz-data-abstract`.

## 6. Open questions

| # | About | Question | Best guess used | Who could answer |
|---|---|---|---|---|
| O1 | S1 | Is this an assumed persona, or is there a real journalist whose workflow we should fit? | Assumed persona (course scenario) | user |
