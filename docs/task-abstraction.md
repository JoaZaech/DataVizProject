# Task abstraction: Germany's electricity supply since the energy crisis (SMARD 2021–2025)

| | |
|---|---|
| **Status** | confirmed by user (primaries Q1, Q3, Q4; 3 decisions); 1 open question (O1) |

## 1. Tasks per question

### Q1: How much of Germany's electricity comes from renewables now compared to 2021, and in which months did wind and solar produce more than half of our power?

**Real need:** Verify politicians' claims about renewable shares and pick concrete months as examples for the article.

**Marked:** How much of _electricity_ **comes** from _renewables_ **now compared to** _2021_, and in which _months_ did _wind and solar_ **produce more than half** of _our power_? · Real need: **verify** _claims_ about _renewable shares_ and **pick** concrete _months_.

**Sorted:** task verbs: comes-compared (compare over time), produce-more-than-half (locate threshold crossing), verify, pick · delivery verbs (dropped): none · data: `renewable_share`, `windsolar_share`, `gen_total`, `date` (year, month) · targets: trend/change, threshold-crossing months (features)

**Abstract task(s):**
- T1a: **compare** the `renewable_share` of 2025 against 2021 and read its **trend** across 2021–2025, on total generation (`gen_total`). Analyze: discover (verify hypothesis) → present. Search: lookup (years known). Query: compare.
- T1b (chained): **locate** the _months_ where monthly `windsolar_share` > 0.5 and **identify** them by name. Analyze: discover. Search: locate (months unknown). Query: identify. Target: features (threshold-crossing months).

**Testable as:** the renewable-share value for 2021 vs 2025 (and the line between), and the 8 months whose wind+solar bar crosses the 50%-of-generation line (2023-07; 2024-04, 09; 2025-05, 06, 08, 09, 10).

**Real-need check:** unchanged — "verify claims" = verify hypothesis on the trend; "pick months" = locate + identify features.

**Missing data:** none — `renewable_share`, `windsolar_share` derived on the card. Daily spread of wind+solar share is wide (0.03–0.78); carried to encoding to show spread behind the monthly summary.

### Q2: How extreme did prices get in the 2022 crisis, how much did gas and coal run then, and how long until prices were back to normal? *(secondary)*

**Real need:** Identify the exact peak and the end of the crisis so the article can state when and how quickly the market recovered.

**Marked:** How **extreme** did _prices_ get, how much did _gas and coal_ **run**, how long until _prices_ **back to normal**? · Real need: **identify** _peak_ and _end_ of crisis.

**Sorted:** task verbs: get-extreme (locate extreme), run (compare generation), back-to-normal (locate recovery point) · delivery: none · data: `price_Germany/Luxembourg`, `coal_total`, `gen_Fossil gas`, percentile price band · targets: extremes (peak), feature (recovery point), trend (gas/coal)

**Abstract task(s):**
- T2a: **locate** the **extreme** (peak) of `price_Germany/Luxembourg` over time. Discover → present; search locate; query identify.
- T2b (chained): **locate** the point where the monthly-average price is back inside the 10th–90th percentile area (`price_typical_band`) for 3 months in a row (domain D4). Search locate; query identify. Target: feature.
- T2c: **compare** price, supply by source, demand and trade **before, during and after** the crisis, on the same months. Query compare/summarize.
- T2e (user, 2026-12-24): **browse** a chosen month day by day and **compare** it with the same month in other years. Search: browse. Target: difference and trend, not cause.

- T2f (user, 2026-12-24): **derive** the parts of a period's price difference (demand, wind + solar, nuclear, unexplained) and **compare** them; see imports and their cost. Target: parts of a value, not cause.

T2b is read as the end of the crisis range that follows from the reader's line (user, D6).

**Testable as:** the date of peak price, the month the average line stays inside the percentile area, and price and uncovered demand peaking on the same days.

**Real-need check:** unchanged.

**Missing data:** fuel and CO₂ prices are not in the data, so the price level of a year cannot be explained. Card rows: `price_month`, `price_month_high`, `price_typical_band`.

### Q3: After the last nuclear plants shut down in April 2023, what replaced their power — more coal, more renewables, or more imports? *(PRIMARY)*

**Also (user):** compare before against after in detail (by source, by country, supply over time) so the change can be investigated, not only read off.

**Real need:** Fact-check the public claim that nuclear was replaced mainly by coal and imports, and report which source actually filled the gap.

**Marked:** After _nuclear plants_ **shut down** (April 2023), what **replaced** their _power_ — more _coal_, more _renewables_, or more _imports_? · Real need: **fact-check** the _claim_, **report** which _source_ filled the _gap_.

**Sorted:** task verbs: replaced (compare before/after change), fact-check (verify), report (present) · delivery: none · data: `nuclear_exit_period`, `gen_change_nuclear_exit` (coal, renewables, gas, net imports), `gen_Nuclear` · targets: change/dependency across candidate sources

**Abstract task(s):**
- T3: **derive** the post-minus-pre daily-mean change (`gen_change_nuclear_exit`) for each candidate — `coal_total`, `gen_renewable_total`, `gen_Fossil gas`, net imports (`flow_Net export`) — across the `nuclear_exit_period` boundary (2023-04-15), **then compare** them to see which rose most. Analyze: discover (verify hypothesis) → present. Search: lookup (boundary known). Query: compare. Target: change across sources.

**Testable as:** the before→after change for each source; the viewer reads that coal **fell** (−162 GWh/day) while renewables (+76) and net imports (+130) rose — contradicting "replaced by coal".

**Real-need check:** unchanged in action; **sharpened in scope** — the data shows *what changed around the exit*, not *what caused* the change (demand and other factors also shifted). Report as association, not causation (see Missing data).

**Missing data:** none for the comparison. **Causal attribution cannot be answered**: the data cannot isolate what the lost nuclear MWh were *replaced by*; it shows concurrent changes in each source. State this limit in the article.

### Q4: Has Germany turned from an electricity exporter into an importer since 2021, and which neighbours do we buy from / sell to most? *(PRIMARY)*

**Real need:** Explain whether Germany now depends on neighbours and name the countries that matter most.

**Marked:** Has Germany **turned from exporter into importer** since _2021_, and which _neighbours_ do we **buy from / sell to most**? · Real need: **explain** _dependence_, **name** the _countries_.

**Sorted:** task verbs: turned-from-into (trend/sign change), buy/sell-most (rank extremes) · delivery: none · data: `net_balance_period` (yearly), `country_gross_import`, `country_gross_export`, `country_net_flow` · targets: trend (export→import), extremes (top partners)

**Abstract task(s):**
- T4a: **summarize** the yearly `net_balance_period` and **locate** the year its sign flips (exporter→importer). Analyze: discover → present. Search: locate. Query: summarize. Target: trend.
- T4b (chained): **rank** the 11 neighbours by `country_gross_import` (buy) and by `country_gross_export` (sell), with `country_net_flow` shown alongside, and **identify** the top partners. Search: locate; query: compare (rank). Target: extremes over the aggregated flow set.
- T4c (chained, user 2026-12-24): for the months chosen for T4b, **explain what changed when exports turned into imports**: **compare** electricity used and made, by source, and price between the chosen months that imported and the same months of 2021–2022; **browse** how used, made and traded ran through the chosen months. Analyze: discover. Search: browse. Query: compare. Target: difference and trend, not cause.

**Testable as:** the year net balance crosses zero (2023); and the ranked partners — buy most from France/Denmark/Netherlands/Norway, sell most to Austria/Switzerland/Poland/Czech.

**Real-need check:** unchanged — "dependence" = the sign flip plus net balance per country; "name the countries" = rank + identify extremes.

**Missing data:** none — `net_balance_period`, `country_gross_import/export`, `country_net_flow` derived on the card. Base confirmed as **gross volume, net shown** (D1).

### Q5: On days with almost no wind and sun, how expensive did power get and how much came from conventional plants or imports — and are we handling these days better in 2025 than 2021? *(secondary)*

**Real need:** Find the worst Dunkelflaute episodes as concrete cases and judge whether supply security on such days improved.

**Marked:** On _days_ with **almost no wind and sun**, how **expensive** did _power_ get and how much came from _conventional plants_ or _imports_, are we **handling** these days **better** in _2025_ than _2021_? · Real need: **find** worst _episodes_, **judge** whether security **improved**.

**Sorted:** task verbs: find worst (locate outliers), get-expensive / came-from (identify values), handling-better / improved (compare across years) · delivery: none · data: `is_low_re`, `windsolar_load_share`, `price_Germany/Luxembourg`, `gen_conventional_total`, `flow_Net export` · targets: outliers (worst days), comparison across years

**Abstract task(s):**
- T5a: **derive** `is_low_re` (bottom p10 of `windsolar_load_share`), **then locate** the worst low-RE _episodes_ and **identify** their price, conventional output and net imports. Discover; search locate (browse within the low-RE subset); query identify. Target: outliers.
- T5b (chained): **compare** `price_Germany/Luxembourg`, `gen_conventional_total` and net imports on low-RE days between 2021 and 2025. Query compare/summarize. "Better" = lower price **and** less conventional/import reliance (D2). Target: change across years.

- T5c (user, 2026-12-24): **derive** the low days from thresholds the reader sets, then **compare** each supply source on those days with the days around them, **locate** a spell and **browse** it day by day. Analyze: discover. Search: browse. Query: compare. Target: difference and trend, not cause.
- T5d (user, 2026-12-24): **derive** each measure’s daily change against the days around and **compare** which move together (wind, solar, demand, net imports, gas, coal, price). Analyze: discover. Search: explore. Query: compare. Target: correlation, **not cause**.

**Testable as:** the specific worst low-RE dates; and the 2021-vs-2025 means on low-RE days (price 176, conventional 929 GWh, net imports 69 GWh on low-RE days overall — split by year for the trend).

**Real-need check:** unchanged; "better" pinned to the multi-signal definition (D2).

**Missing data:** none. “Came from” is what changed against the days around, not what caused it. Day counts differ by year and with the reader’s thresholds, so the count is shown with every year.

## 2. Summary

| Domain question | Real need | Abstract task (action + target + data) | Attributes used | Derived or missing |
|---|---|---|---|---|
| Q1 *(primary)* | Verify renewable-share claims, pick example months | T1a compare+trend `renewable_share` 2021↔2025; T1b locate+identify months `windsolar_share`>0.5 | `renewable_share`, `windsolar_share`, `gen_total`, `date` | derived; none missing |
| Q2 *(secondary)* | Pin crisis peak and recovery date | T2a locate extreme price; T2b locate recovery vs percentile area; T2c compare the system before/during/after; T2e browse a month | `price_Germany/Luxembourg`, neighbours' price, `gen_*`, `load_*`, `flow_Net export`, France flows | derived (band, monthly high, crisis range) |
| Q3 *(primary)* | Fact-check "nuclear → coal/imports" | T3 derive before/after change, then compare across coal/renewables/gas/imports | `nuclear_exit_period`, `gen_change_nuclear_exit`, `gen_Nuclear` | derived; **causal part unanswerable** |
| Q4 *(primary)* | Explain dependence, name key countries, analyse the imports | T4a summarize yearly net balance + locate sign flip; T4b rank neighbours by gross, net shown; T4c compare electricity used and made in the importing months with the same months of the export years | `net_balance_period`, `country_gross_import/export`, `country_net_flow`, `importing_vs_before`, `made_total` | derived; **causal part unanswerable** |
| Q5 *(secondary)* | Find worst low-RE episodes, judge improvement, see what made up the gap | T5a locate outliers; T5b compare 2021↔2025 on low days; T5c compare sources against the days around, browse a spell | `is_low`, `gap_change`, `gen_*`, `load_grid load`, `price_Germany/Luxembourg`, `flow_Net export` | derived; **causal part unanswerable** |

## 3. Ranking

| Rank | Task | Primary? | Why |
|---|---|---|---|
| 1 | Q1 (T1a+T1b) | **yes** | The "cleaner?" thesis; target = trend + threshold-crossing features, distinct from the others |
| 2 | Q4 (T4a+T4b) | **yes** | The "dependent on neighbours?" thesis; target = trend sign-flip + ranked flow set (Sankey/bars), a distinct idiom |
| 3 | Q3 (T3) | **yes** | High-news fact-check with a clear, surprising result; target = before/after change across sources, distinct action (derive+compare) |
| 4 | Q5 | no | Supports "more secure" but overlaps Q3/Q2 on sources and price; strong secondary |
| 5 | Q2 | no | Backdrop/context; single-series extreme + recovery, least decision-critical for the 2025 verdict |

**Primaries differ in action/target:** Q1 = compare trend + locate features; Q4 = summarize trend + rank extremes over a flow set; Q3 = derive change + compare across sources. No two are the same lookup.

## 4. Consistency check

- [x] Every attribute in a primary task appears on the data card (raw or derived): all of `renewable_share`, `windsolar_share`, `gen_total`, `nuclear_exit_period`, `gen_change_nuclear_exit`, `net_balance_period`, `country_gross_import/export`, `country_net_flow` are on the card (the Q3/Q4 derived rows were added this block).
- [x] Every derived attribute is needed by at least one task: yes (Q2's `price_typical_band` and its recovery/crisis-window features were added to the card when Q2 was encoded).
- [x] Every attribute kept on the card is used by at least one task, or the card says why: `price_∅ DE/LU neighbours` and `load_Residual load` are secondary/context (card §3 marks them so); used by Q2/Q5.
- [x] Every data issue affecting a primary task has a handling: the 2023-06-17 missing-flow day (I3) touches Q4 — handled by `flow_missing` flag, excluded from the flow aggregates (D5 on the card).
- [x] Every compared count/sum has the base the task means, and aggregates passed the check: Q1 share of total gen; Q3 per-day mean (unequal 835/991-day periods, so mean not sum); Q4 gross totals and net (raw) — all checked. **Spread to show:** daily wind+solar share (Q1), per-day values on low-RE days (Q5).
- [x] No task contains an output verb or chart type: checked (the "Sankey" intent lives on the data card as an idiom note, not in the tasks).
- [x] Each primary task answerable with the data: Q1 yes; Q4 yes; Q3 yes for *what changed*, **no for causal replacement** (stated).
- [x] Visualized dataset type fits the primaries: time-series table fits Q1/Q3; the period-aggregated directed-flow set fits Q4's ranking.

Exception: Q3's causal "what replaced nuclear" is accepted as answerable only at the descriptive (concurrent-change) level; the article states the limit.

## 5. Decisions

| # | About | Question | Answer | Consequence |
|---|---|---|---|---|
| D1 | Q4 | Rank neighbours by gross or net? | **Gross volume, net shown alongside** | Added `country_gross_import/export` to the card; ranking by gross traded energy, net balance displayed |
| D2 | Q5 | What counts as "handling better"? | **Lower price AND less conventional/import reliance** on low-RE days | T5b reads price + conventional + net imports, not price alone |
| D3 | primaries | Which 2–3 tasks are primary? | **Q1, Q3, Q4** | Encoding judged against cleaner-trend, nuclear-change, dependence-ranking; Q2/Q5 secondary |
| D4 | build scope | Which questions get an encoding, a prototype and a place in the app? | **All five, Q1–Q5** (user, 2026-12-24) | Q2 and Q5 are built too; the ranking in D3 still says which lead |
| D5 | Q4 | Is reading the trade enough? | **No: a reader must be able to analyse the chosen months’ imports**: the contributing factors, and the difference from usual easy to see (user, 2026-12-24) | T4c |
| D6 | Q2 | What should the reader find, and what should the page show? | **No peak or recovery labels, no correlation views; give the crisis range, then drill into what happened and how bad it was** (user, 2026-12-24) | T2c widened, T2e |
| D7 | Q5 | Who decides what a low day is, and what should the page show for it? | **The reader, by moving the thresholds; an overview, then drill-down into which supply made up the gap. No average bars over dots** (user, 2026-12-24) | T5c |
| D8 | Q5 | May the page show correlations? | **Yes, to look for what lies behind the low days** (user, 2026-12-24); the page titles it `Correlation` and carries no sentence about cause (user, 2026-12-24: no explanatory text). D6 (no correlation views) stays for Q2 | T5d |

## 6. Open questions

| # | About | Question | Best guess used | Who could answer |
|---|---|---|---|---|
| O1 | Q3 boundary | Exact nuclear-exit cut date — 2023-04-15 (plants off) vs a buffer window excluding the ramp-down weeks? | 2023-04-15 hard split | user / SMARD timeline |

## Upstream-fit

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain: the question and its real need | yes | Each primary maps to its domain real need: Q1→verify + pick months, Q3→fact-check which source, Q4→explain dependence + name countries |
| Persona: readable in their moment of use | yes | Lena gets dateable, quotable results — example months, a one-line nuclear verdict, named partner countries — exactly what the topic article needs |
| Data: attribute types, real counts, aggregate integrity | yes | All primary attributes on the card with real profiled numbers; Q3 uses per-day means over the actual 835/991-day split; the one missing day is flagged |

## 7. Next

Primary tasks, one line each:
- **Q1:** compare the renewable share 2021↔2025 and locate the months wind+solar topped half of generation.
- **Q3:** derive the before/after-exit change in coal, renewables, gas and imports, then compare which filled the nuclear gap.
- **Q4:** summarize the yearly net balance to find the exporter→importer flip, then rank neighbours by gross trade with net shown.

What changed after the real-need checks: Q3's scope sharpened from *causal replacement* to *concurrent change* (causal attribution recorded as unanswerable).

Question the data cannot answer: the causal part of Q3 — what the lost nuclear generation was actually *replaced by* (only concurrent shifts are observable).
