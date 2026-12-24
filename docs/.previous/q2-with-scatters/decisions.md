# Prototype decisions: Q2: How extreme did prices get in the 2022 crisis, and what moves the price?

First built unattended on 2026-12-24; revised the same day on the user's reaction. **user** = the user said it; the rest is **assumed** unless marked.

## 1. Domain situation

Lena, a journalist on the Bundesnetzagentur web team, needs the crisis peak, the return to normal and what moves the price, for a topic article.

| # | Decision | Source |
|---|---|---|
| P1 | One page for Q2 alone | user |
| P2 | Persona Lena; no real named person | assumed |
| P3 | Names, values and dates only, no sentence on the page | doc |
| P4 | Title `Power price and what moves with it`; source `Source: SMARD` | assumed |

## 2. Data abstraction

| # | Decision | Source |
|---|---|---|
| P5 | 1826 daily rows, 2021–2025; price is `price_Germany/Luxembourg` | data |
| P6 | Monthly mean, and the dearest day of each month with its date | assumed |
| P7 | Normal area: 10th and 90th percentile of daily prices, €47–225/MWh | doc |
| P8 | Factors in GWh/day: demand minus wind and solar, wind, demand, solar (drivers); coal, gas, net imports (responses). Net imports = −`flow_Net export` | assumed |
| P9 | r = Pearson per calendar year, averaged over the five | assumed |
| P10 | A missing value is skipped, never read as zero | assumed |

## 3. Task abstraction

| # | Decision | Source |
|---|---|---|
| P11 | The reader locates the peak and the return to normal; the page marks neither | user |
| P12 | Show what moves the price, with its correlation | user |

## 4. The visualization

| # | Decision | Source |
|---|---|---|
| P13 | No peak label or dot, no `Back to normal` label or dot | user |
| P14 | No daily line over time | user |
| P15 | Price chart: monthly mean (strong) and dearest day of the month (thin); the date of that day on hover | assumed |
| P16 | No window-mean segments, and no such blocks on any visualization | user |
| P17 | Coal and gas over time removed; both sit in the ranking as responses | assumed |
| P18 | Ranking: dot plot from −1 to +1, `Drivers` and `Responses`, strongest first | assumed |
| P19 | Scatter of daily price against the chosen factor, one frame per year on shared scales, each with its r | assumed |
| P20 | Click a ranking row to choose the factor; starts on demand minus wind and solar | assumed |
| P21 | Percentile area kept | assumed |
| P22 | Ink and grey only | assumed |

**Upstream-fit**

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain | partly | Gas and coal "how much" is only in the scatter now (P17) |
| Persona | unsure | r and scatters go beyond the assumed chart literacy |
| Task | yes | Peak and recovery are read; drivers are ranked and drawn |
| Data | yes, one gap | Fuel and CO₂ prices are not in the data, so 2022's higher level is not explained |

## 5. Build

| # | Decision | Source |
|---|---|---|
| P23 | D3 and the project kit; model in `src/model/q2.ts`, views in `src/charts/` | doc |

- **Build:** from `prototypes/`, `Q=q2-prices npx vite build && mv q2-prices/dist/q2-prices/app.html q2-prices/index.html && rm -r q2-prices/dist`.
- **Tests:** `node --test q2-prices/src/model/q2.test.ts`, 7 pass.
- **Checked on screenshots:** 1440 × 780 (default, gas chosen, price hover, scatter hover, highest-day line off) and 800 px wide.
- **Not checked:** keyboard use and the changed-data and cold-glance tests (their earlier results were for the old page).

## 6. Open

- [ ] P6 monthly mean and dearest day as the resolution
- [ ] P8 the factor list and the driver / response split
- [ ] P9 which correlation
- [ ] P17 coal and gas over time removed
- [ ] P18–P20 ranking, scatters, click
- [ ] P21 is the percentile area also an unwanted block?

## 7. Outcome

Not settled: the user has not yet reacted to this version.

**What changed along the way:** The first version labelled the peak and the recovery, drew daily prices, and put coal and gas with window-mean blocks under the price. The user rejected all of these and asked for the price drivers. Kept in `docs/.previous/q2-before-drivers/`.

## 8. Link
