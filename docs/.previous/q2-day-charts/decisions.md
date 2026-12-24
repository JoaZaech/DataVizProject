# Prototype decisions: Q2: How extreme did prices get in the 2022 crisis, and what moves the price?

First built unattended on 2026-12-24; revised the same day on the user's reaction. **user** = the user said it; the rest is **assumed** unless marked.

## 1. Domain situation

Lena, a journalist on the Bundesnetzagentur web team, needs the crisis peak, the return to normal and what moves the price, for a topic article.

| # | Decision | Source |
|---|---|---|
| P1 | One page for Q2 alone | user |
| P2 | Persona Lena; no real named person | assumed |
| P3 | Names, values and dates only, no sentence on the page | doc |
| P4 | Title `Power price and what moves it`; source `Source: SMARD` | assumed |

## 2. Data abstraction

| # | Decision | Source |
|---|---|---|
| P5 | 1826 daily rows, 2021–2025; price is `price_Germany/Luxembourg` | data |
| P6 | Monthly mean, and the dearest day of each month with its date | assumed |
| P7 | Normal area: 10th and 90th percentile of daily prices, €47–225/MWh | doc |
| P8 | Driver drawn: demand minus wind and solar (`load_Residual load`), GWh/day | data |
| P9 | Chosen by correlation analysis, kept in `docs/encoding/q2.md`, not shown | user |
| P10 | A missing value is skipped, never read as zero | assumed |

## 3. Task abstraction

| # | Decision | Source |
|---|---|---|
| P11 | The reader locates the peak and the return to normal; the page marks neither | user |
| P12 | Show what moves the price in charts chosen from the findings; no correlation, scatter or regression views | user |

## 4. The visualization

| # | Decision | Source |
|---|---|---|
| P13 | No peak label or dot, no `Back to normal` label or dot | user |
| P14 | No daily line over time | user |
| P15 | Price chart: monthly mean (strong) and dearest day of the month (thin); the date of that day on hover | assumed |
| P16 | No window-mean segments, and no such blocks on any visualization | user |
| P17 | Coal and gas over time removed: they follow the price | assumed |
| P18 | Below the course: the chosen month's daily price, and under it the demand wind and solar did not cover, same days | assumed |
| P19 | Click or Enter on a month chooses it; starts on the latest month, so no extreme is picked for the reader | assumed |
| P20 | Month axes fit the month, from zero | assumed |
| P21 | Percentile area kept | assumed |
| P22 | Ink and grey only | assumed |

**Upstream-fit**

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain | partly | Gas and coal "how much" is no longer shown (P17) |
| Persona | yes | Line charts only |
| Task | yes | Peak and recovery are read; the month charts show what the price follows |
| Data | yes, one gap | Fuel and CO₂ prices are not in the data, so 2022's higher level is not explained |

## 5. Build

| # | Decision | Source |
|---|---|---|
| P23 | D3 and the project kit; model in `src/model/q2.ts`, views in `src/charts/` | doc |

- **Build:** from `prototypes/`, `Q=q2-prices npx vite build && mv q2-prices/dist/q2-prices/app.html q2-prices/index.html && rm -r q2-prices/dist`.
- **Tests:** `node --test q2-prices/src/model/q2.test.ts`, 6 pass.
- **Checked on screenshots:** 1440 × 780 (start, two clicked months, day hover) and 700 px wide.
- **Not checked:** keyboard use, and the changed-data and cold-glance tests.

## 6. Open

- [ ] P6 monthly mean and dearest day as the resolution
- [ ] P17 coal and gas over time removed
- [ ] P18–P20 month charts, start month, fitted axes
- [ ] P21 is the percentile area also an unwanted block?

## 7. Outcome

Not settled: the user has not yet reacted to this version.

**What changed along the way:** The first version labelled the peak and the recovery, drew daily prices, and put coal and gas with window-mean blocks under the price. The user rejected all of these and asked for the price drivers (`docs/.previous/q2-before-drivers/`). A second version showed them as a correlation ranking with scatter plots; the user wants the analysis to choose the charts, not to appear on the page (`docs/.previous/q2-with-scatters/`).

## 8. Link
