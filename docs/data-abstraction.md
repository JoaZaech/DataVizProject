# Data abstraction: SMARD German electricity market, 2021–2025 (daily)

| | |
|---|---|
| **File(s)** | `data_cleaned.csv` |
| **Metadata** | SMARD Download Center, Bundesnetzagentur — https://www.smard.de/en/downloadcenter/download-market-data (CC BY 4.0). Units/labels confirmed from SMARD portal. The raw SMARD export (~57 columns) was already cleaned upstream to the 40 value attributes + `flow_missing` flag in this file; original per-source quarter-hourly values were aggregated to daily. |
| **Status** | draft: 1 open question (O1); 5 decisions confirmed by user |

## 1. Dataset

| | |
|---|---|
| **Dataset type(s)** | Possible: **table** (flat, one row per day = a time series); **multidimensional table** (day × generation source → MWh, if pivoted long); **set** of directed Germany↔neighbour trade flows, **aggregated over a period** (not a time-varying graph). **Visualized: table (time series)** — DQ1, DQ2, DQ3, DQ5 are all trends and episodes over time; a derived **set of period-aggregated directed flows** (Germany→country export, country→Germany import) serves DQ4. *Intended idiom for DQ4: a Sankey / flow diagram of those aggregated flows — chart choice is confirmed later in `viz-encoding`. No temporal network graph is planned.* |
| **Transformation** | None for the time-series view (file is already a tidy daily table). For DQ4: aggregate the per-country `(export)`/`(import)` attributes over the chosen period into directed Germany→country and country→Germany flow totals (a static flow set, ready for a Sankey or a ranking), not a per-timestep network. |
| **Availability** | **Static**: a single exported file covering 2021-01-01 to 2025-12-31; no live updates needed for the article. |
| **Size** | 1826 items × 41 attributes raw; 41 attributes kept (+11 derived); 615 KB on disk → ships as-is (CSV ~600 KB, or ~150 KB gzipped); loads whole in the browser, well under 10 MB — no aggregation needed for size. |

## 2. Items and structure

| File | Item: one row/record is | Count | Key | Uniqueness checked? | Links to |
|---|---|---|---|---|---|
| `data_cleaned.csv` | one calendar day in Germany (daily aggregate) | 1826 | `date` (simple) | yes: 0 duplicates, contiguous daily, no gaps | none (single file) |

| | |
|---|---|
| **Unambiguous key?** | yes: `date` is unique by meaning (one row per calendar day) |
| **Not a key** | none |
| **Links** | For DQ4 only (derived, period-aggregated): directed Germany → neighbour (export) and neighbour → Germany (import), per the 11 `flow_*` country pairs — a static flow set for a Sankey/ranking, not a time-varying network |
| **Positions** | none |
| **Grid** | none |
| **Clusters / sets / lists** | Derived for DQ4: a ranked list/set of the 11 neighbours by traded volume |
| **Hierarchy (tree)** | Attribute hierarchy on generation: source → {renewable, conventional} → total gen; on time: day → month → year |

## 3. Attributes (kept)

Generation and flow values are MWh per day; price is €/MWh. The 11 `flow_*COUNTRY (export)` and 11 `flow_*COUNTRY (import)` attributes share the rows below.

| Attribute | Attribute type | Ordering direction | Unit | Meaning | Source | Data type | Data model | Confidence |
|---|---|---|---|---|---|---|---|---|
| `date` | quantitative | sequential (cyclic within year) | ISO yyyy-mm-dd | the day; time key of the series | D+M | attribute (key) | date string | clear |
| `gen_Biomass` | quantitative | sequential | MWh/day | renewable generation | D+M | attribute | float | clear |
| `gen_Hydropower` | quantitative | sequential | MWh/day | renewable | D+M | attribute | float | clear |
| `gen_Wind offshore` | quantitative | sequential | MWh/day | renewable; part of wind+solar | D+M | attribute | float | clear |
| `gen_Wind onshore` | quantitative | sequential | MWh/day | renewable; part of wind+solar | D+M | attribute | float | clear |
| `gen_Photovoltaics` | quantitative | sequential | MWh/day | renewable (solar); part of wind+solar | D+M | attribute | float | clear |
| `gen_Other renewable` | quantitative | sequential | MWh/day | renewable | D+M | attribute | float | clear |
| `gen_Nuclear` | quantitative | sequential | MWh/day | conventional; **0 on 991 days from the Apr-2023 phase-out** (real, not missing) | D+M | attribute | float | clear |
| `gen_Lignite` | quantitative | sequential | MWh/day | conventional (brown coal); part of "coal" | D+M | attribute | float | clear |
| `gen_Hard coal` | quantitative | sequential | MWh/day | conventional; part of "coal" | D+M | attribute | float | clear |
| `gen_Fossil gas` | quantitative | sequential | MWh/day | conventional (gas) | D+M | attribute | float | clear |
| `gen_Hydro pumped storage` | quantitative | sequential | MWh/day | storage; counted as renewable **by user decision** (D3), SMARD treats as storage | D+M | attribute | float | confirmed (D3) |
| `gen_Other conventional` | quantitative | sequential | MWh/day | conventional | D+M | attribute | float | clear |
| `load_grid load` | quantitative | sequential | MWh/day | electricity consumed (grid load); denominator for low-RE share (D1) | D+M | attribute | float | clear |
| `load_Residual load` | quantitative | sequential | MWh/day | load minus must-run renewables (SMARD definition); context for DQ5 | D+M | attribute | float | clear |
| `flow_Net export` | quantitative | diverging (0 = balanced) | MWh/day | net cross-border balance; + = net export, − = net import (959 import days) | D+M | attribute | float | clear |
| `flow_<COUNTRY> (export)` | quantitative | sequential | MWh/day | exports DE→country, ≥ 0 (11 attrs) | D+M | attribute | float | clear |
| `flow_<COUNTRY> (import)` | quantitative | sequential (sign fixed ≤ 0) | MWh/day | imports country→DE, ≤ 0 (11 attrs) | D+M | attribute | float | clear |
| `price_Germany/Luxembourg` | quantitative | diverging (0 = free; 6 negative days) | €/MWh | day-ahead wholesale price, DE/LU bidding zone; the price used throughout | D+M | attribute | float | clear |
| `price_∅ DE/LU neighbours` | quantitative | diverging | €/MWh | neighbours' average price; secondary/context for price comparison | D+M | attribute | float | clear |
| `flow_missing` | categorical | — | — | data-quality flag; True on 1 day (2023-06-17) with missing cross-border data | D | attribute | bool | clear |

## 4. Derived attributes

| Attribute | Formula / procedure | Uses (raw) | Base | Aggregate check | Why (question it serves) |
|---|---|---|---|---|---|
| `gen_total` | sum of all 12 `gen_*` | all `gen_*` | raw (total generation) | sum reconciles with per-source; range 1.9–4.6 M MWh/day | denominator for all shares |
| `gen_renewable_total` | 6 renewables + `gen_Hydro pumped storage` | renewables, pumped storage | raw | — | DQ1 |
| `renewable_share` | `gen_renewable_total / gen_total` | above | share of total gen | yearly mean 0.434→0.483→0.580→0.607→0.611 (2021→25); daily spread wide | DQ1 (cleaner?) |
| `windsolar` | Wind offshore + Wind onshore + Photovoltaics | 3 `gen_*` | raw | — | DQ1, DQ5 |
| `windsolar_share` | `windsolar / gen_total` | windsolar, gen_total | share of total gen | **8 of 60 months > 50%** (2023-07, 2024-04/09, 2025-05/06/08/09/10); monthly 0.25–0.61; daily 0.03–0.78 (spread hides monthly → show spread at encoding) | DQ1 (which months > half) |
| `wind_load_share`, `solar_load_share` | `(Wind offshore + onshore) / load`, `Photovoltaics / load` | 3 `gen_*`, grid load | share of load | medians 24 % and 12 %; solar strongly seasonal (median 2 % in December, 23 % in June) | DQ5 definition |
| `is_low` | `wind_load_share ≤ W` and/or `solar_load_share ≤ S`, **W, S and the choice of both / wind / solar set by the reader** (D1, D2) | the two shares | — (flag) | at the start values (12 %, 5 %, both): 73 days; wind only rule 428, solar only rule 501 | DQ5 |
| `gap_change` | a low day’s value minus the mean of the days within ±45 days that are not low (at least 5 of them), per source, load and price | `gen_*`, `flow_Net export`, load, price | raw | at the start values, per low day: wind −387, solar −28, load +45; imports +155, coal +167, gas +115 GWh | DQ5 (what made up the gap) |
| `gen_conventional_total` | Nuclear+Lignite+Hard coal+Fossil gas+Other conventional | 5 `gen_*` | raw | mean 591k MWh/day | DQ2, DQ3, DQ5 |
| `coal_total` | Lignite + Hard coal | 2 `gen_*` | raw | — | DQ2, DQ3 ("coal") |
| `country_gross_import` / `country_gross_export` | per country, sum of `(import)` / `(export)` over the period (11 each) | `flow_*` pairs | raw (and share of total trade for ranking) | **rank by gross** (D4): top import partners France 66.9 / Denmark 49.2 / Netherlands 43.5 / Norway 30.7 TWh; top export Austria 59.4 / Switzerland 53.4 / Poland 44.9 / Czech 37.4 TWh | DQ4 (who we buy/sell most — gross, net shown) |
| `country_net_flow` | per country: `(export) + (import)` (11 instances) | `flow_*` pairs | raw | net per country: net-import France −49 / Denmark −32 / Norway −24; net-export Poland +42 / Austria +31 / Switzerland +30 TWh | DQ4 (net dependence, shown alongside gross) |
| `net_balance_period` | sum of `flow_Net export` over a period | flow_Net export | raw | yearly: +20.0/+27.5/−8.6/−24.8/−18.2 TWh (2021→25) → flips to net importer in 2023 | DQ4 (exporter→importer?) |
| `importing_vs_before` | per attribute, the mean day of the chosen months with net imports (all chosen months if none), and the mean over those days of the 2021–2022 mean of their calendar month. Attributes: grid load (`used`), each supply group, their total, net balance, both prices | `gen_*`, `load_grid load`, `flow_Net export`, `price_*` | GWh per day; €/MWh | the baseline is two years, one of them a price crisis (2022) | T4c |
| `made_total` | wind, solar, water and biomass (hydro, biomass, pumped storage, other renewable), nuclear, coal, gas, other conventional | `gen_*` | GWh per day | made − used does not equal net imports (April–October 2023: 73 against 97 GWh a day) | T4c |
| `price_gap` | `price_Germany/Luxembourg − price_∅ DE/LU neighbours`, per period | `price_*` | €/MWh | the neighbours’ figure is an average, not a particular border | T4c |
| `factor_link` | per factor, correlation with net imports of daily values after subtracting each month’s mean from both (season and trend taken out), all loaded days | the factors above, `flow_Net export` | −1 to 1 | 2021–2025: demand left after wind and solar 0.82, wind −0.81, coal about 0.5, gas 0.58, price gap 0.56, demand 0.17, solar −0.08, nuclear 0.03. Across single years: wind −0.78 to −0.87, price gap 0.47 to 0.70. Nuclear has no daily link but its end shifted the level | T4c |
| `nuclear_exit_period` | categorical: before / after **2023-04-15** (last German NPPs off) | `date` | — (flag) | 835 days before, 991 after | DQ3 (segment the gap) |
| `gen_change_nuclear_exit` | post-minus-pre **daily-mean** MWh for each candidate source (handles unequal 835/991-day periods) | Nuclear, `coal_total`, `gen_Fossil gas`, `gen_renewable_total`, `flow_Net export` | per day (mean) | pre→post (MWh/day): Nuclear −125,714; **Coal −162,407 (fell)**; Gas +8,218; Renewables +75,921; Net imports +129,865 | DQ3 (what replaced nuclear) |
| `renewable_share_excl` | $\mathrm{shown} / (\mathrm{shown} + \mathrm{conventional})$, shown = the renewable groups (Wind / Solar / Other) still ticked in the legend; an unticked group leaves numerator and denominator. Conventional share is 100 % minus this | `gen_month_<group>` | share of shown renewables plus conventional | without Other renewable: 26 months over 50 % instead of 39, latest 12-month mean 55.4 %; solar alone: 30.6 % | DQ1 legend recalculation, head to head with conventional (user, 2026-12-24) |
| `renewable_share_roll12` | 12-month trailing mean of monthly `renewable_share` (derived in the DQ1 redesign) | `renewable_share` | smoothed share | rises 0.37→0.62 (2021→2025); strips seasonality so the trend reads under the monthly zig-zag | DQ1 overview line (**new**, from teacher feedback) |
| `price_month` | monthly mean of daily `price_Germany/Luxembourg` (a rate → averaged, not summed) | price_Germany/Luxembourg | €/MWh, monthly | 60 months, 47.1–465.2 (peak 2022-08); daily peak 699.4 on 2022-08-26 is shrunk by the mean → daily kept as the spread behind it | DQ2 (peak, recovery) (**new**, Q2 encoding) |
| `price_typical_band` | **10th–90th percentile of all loaded daily prices** (on 2021–2025: €47–225/MWh) (D6); a reference area, not a per-day attribute | price_Germany/Luxembourg | €/MWh | Recomputed from the loaded rows; includes the crisis years, so it is wide | DQ2 ("back to normal") (**new**) |
| `price_month_high` | dearest day of each month, with its date | price_Germany/Luxembourg | €/MWh, monthly | 60 months; highest 699.4 on 2022-08-26 | DQ2 (peak) |
| `crisis_range` | months above a reader-set price, a stretch ending after 3 months at or below it | price_month | interval | at €130: 2021-10 to 2022-12 | DQ2 |
| `price_breakdown` | β × change in demand, wind + solar, nuclear against Jan–Aug 2021, plus the remainder | price, `load_grid load`, wind, solar, nuclear | €/MWh | crisis: −2, −3, +5, +162 | DQ2 |
| `import_value`, `export_value`, `demand_value` | energy × German day-ahead price | `flow_*`, `load_grid load`, price | €M/day | estimate | DQ2 |
| `gen_month_<group>` | monthly sum (TWh) of each contribution group: **Wind** (on+off), **Solar** (PV), **Other renewable** (biomass+hydro+other+pumped storage), **Non-renewable** (nuclear+lignite+hard coal+gas+other conv.) | the `gen_*` columns, grouped | raw monthly TWh, shared scale | yearly TWh: Wind 114→133, Solar 46→74, Other-ren 63→61, Non-ren 289→170 (2021→25) | DQ1 "dig deeper" small multiples / stacked area (**new**) |
| `gen_<gran>_<group>` + `renewable_share_<gran>` | the same group TWh sums and renewable share re-aggregated at **week** (Mon-start) and **day**, plus a ~1-yr trailing mean (12 mo / 52 wk / 365 d) | the `gen_*` columns | raw TWh per period; shares over total gen | sums reconcile across month/week/day to <1 TWh (checked); 158 of 262 weeks ≥50% | DQ1 **semantic zoom** idiom (**new, Q1 iterate**): granularity steps month→week→day as the user zooms in |

## 5. Dropped attributes

| Attribute | Attribute type | Reason (one) |
|---|---|---|
| (none) | — | upstream cleaning already removed the ~17 unused raw SMARD columns; all 41 attributes in this file are kept |

## 6. Data issues

| # | Check | Finding (counts) | Handling | Why |
|---|---|---|---|---|
| I1 | Duplicates in the key | none (0 duplicate dates, contiguous daily) | keep | clean key |
| I2 | Implausible or impossible values | none impossible. Nuclear = 0 on 991 days (post-phase-out, real); 6 negative DE/LU price days (real market); net export negative = import (real) | keep and show | all structurally valid; negatives and zeros carry the story |
| I3 | Missing values: encoding and count | 3 nulls total, all on **2023-06-17**: `flow_Net export`, `flow_France (export)`, `flow_France (import)` | flag | flagged by `flow_missing`; keep the row (gen/price intact), exclude its 3 flow values from flow aggregates |
| I4 | Inconsistent units or number formats | none — MWh/day across gen & flow, €/MWh price, ISO dates, decimal point | keep | consistent |
| I5 | Orphan links / unmatched joins | n.a. (single file); all 11 neighbours present every day | — | — |
| I6 | Labels vs measurements, and drift over time | structural shifts only: Nuclear → 0 from Apr 2023 (phase-out), net balance flips sign 2022→2023 — both real, not recording drift. No spurious label drift | keep and show | these shifts are the subject, not artefacts |
| I8 | Low days compared with all other days mix up the seasons | low days cluster in winter | compare with days within ±45 days; a low day with fewer than 5 such days is left out and counted (happens only in solar-only rules) | assumed |
| I7 | Dunkelflaute threshold conflates capacity growth | absolute wind+PV percentile gave fewer low days in later years partly from capacity growth → switched to share-of-load (D1) | derive `is_low` on share-of-load | makes the 2021-vs-2025 comparison fair (D1) |

## 7. Decisions

| # | About | Question | Answer | Consequence |
|---|---|---|---|---|
| D1 | `is_low` | How to define a low-wind-low-sun day for DQ5? | Wind and solar **each** as a share of grid load, each with its own threshold (user, 2026-12-24; earlier: one combined share) | replaces `is_low` and `windsolar_load_share` |
| D2 | `is_low` | Which cutoff? | **The reader’s** (user, 2026-12-24); start values 12 % and 5 % are assumed | settles the old O1 |
| D3 | `gen_Hydro pumped storage` | Count pumped storage as renewable? | Yes (user); share measured against total generation | Carried from domain D1/D2; flag deviation from SMARD in method note |
| D4 | `flow_Net export` | Keep provided net export or recompute from per-country? | Keep provided (authoritative) | Per-country sums reconstruct it to < 1 MWh on 99.3% of days — used as a sanity check only |
| D5 | `flow_missing` | How to handle the 2023-06-17 missing-flow day? | Keep row, flag; exclude its 3 null flow values from flow aggregates | 1 day, negligible; generation/price for that day stay usable |
| D6 | `price_typical_band` | Which range is "normal" for prices? | **10th–90th percentile of all loaded daily prices**; recovery = first **3 months in a row** inside it (user, 2026-12-24) | Follows domain D4; replaces the fixed Jan–Jun 2021 range |

## 8. Open questions

| # | About | Question | Best guess used | Who could answer |
|---|---|---|---|---|
| O2 | `gen_month_<group>` | **Pumped storage grouping:** domain D1/D3 counts pumped storage as **renewable** (→ "Other renewable" group). The teacher's DQ1 mock put "storage" under **Non-renewable**. Which grouping for the contribution panels? | keep D1 (storage = renewable, in Other-renewable); flag the deviation | user / teacher |

## Upstream-fit

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain: the question and its real need | yes | Every DQ maps to kept or derived attributes: DQ1→`renewable_share`/`windsolar_share`, DQ2→`price_Germany/Luxembourg`+`coal_total`/`gen_Fossil gas`, DQ3→`gen_Nuclear`+coal/renewables/`flow_Net export`, DQ4→`country_net_flow`/`net_balance_period`, DQ5→`is_low`+price/conventional/imports |
| Persona: readable in their moment of use | yes | Daily series gives Lena dateable figures, the 8 example months (DQ1) and the worst-day episodes (DQ5) she needs to quote in the article |

## 9. Summary

| Group | Count | Attributes |
|---|---|---|
| Categorical | 1 | `flow_missing` |
| Ordinal | 0 | none |
| Quantitative | 40 | `date`, 12 `gen_*`, 2 `load_*`, `flow_Net export`, 22 country `flow_*`, 2 `price_*` |
| Ordered: sequential | 37 | `date`, all `gen_*`, `load_*`, country `flow_*` (export/import) |
| Ordered: diverging | 3 | `flow_Net export`, both `price_*` |
| Ordered: cyclic | 1 | `date` (month-of-year, for seasonal reading) |
| Derived | 17 | `gen_total`, `gen_renewable_total`, `renewable_share`, `windsolar`, `windsolar_share`, `wind_load_share`, `solar_load_share`, `is_low`, `gap_change`, `gen_conventional_total`, `coal_total`, `country_gross_import`, `country_gross_export`, `country_net_flow`, `net_balance_period`, `nuclear_exit_period`, `gen_change_nuclear_exit` |
| Dropped | 0 | none (upstream-cleaned file) |
| Links | 11 (derived, DQ4) | Germany ↔ each neighbour (export/import), period-aggregated flow set (Sankey/ranking intended) |
| Positions | 0 | none |
| Grids | 0 | none |
| Hierarchies | 2 | source → {renewable, conventional} → total; day → month → year |
