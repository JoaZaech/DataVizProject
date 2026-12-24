# Prototype decisions: Q2: How extreme did prices get in the 2022 crisis, what did the system do, and when was it over?

First built unattended on 2026-12-24, then revised on the user's reactions. **user** = the user said it; the rest is **assumed** unless marked.

## 1. Domain situation

Lena, a journalist on the Bundesnetzagentur web team, writes "cleaner and more secure?" and needs the crisis: when, how bad, what the system did, when it ended, with figures and examples to quote.

| # | Decision | Source |
|---|---|---|
| P1 | One page for Q2 alone | user |
| P2 | Persona Lena; no real named person | assumed |
| P3 | Title `The power price crisis`; source `Source: SMARD` | assumed |

## 2. Data abstraction

| # | Decision | Source |
|---|---|---|
| P4 | 1826 daily rows, 2021–2025; GWh/day and €/MWh; a missing value is skipped | data |
| P5 | Crisis: Sep 2021 – Dec 2022. End from the back-to-normal rule | doc |
| P6 | Crisis start: unbroken run of months above the median daily price | assumed |
| P7 | Comparison on the same months (Jan–Aug) of 2021, 2022, 2025 | assumed |

## 3. Task abstraction

| # | Decision | Source |
|---|---|---|
| P8 | Overview first, then drill into a month | user |
| P9 | Show what happened and how bad; causes are not claimed | user |

## 4. The visualization

| # | Decision | Source |
|---|---|---|
| P10 | Crisis range on the price chart, with its length, average and days above €225 | user (range), assumed (figures) |
| P11 | No peak or recovery labels, no mean blocks, no daily line over five years, no correlation or scatter views | user |
| P12 | Range drawn as two lines and a bracket, not a filled area | assumed |
| P13 | Table: before, during, after | assumed |
| P14 | Eight small line charts: price with neighbours, uncovered demand, wind + solar, demand, coal, gas, nuclear, net exports | assumed |
| P15 | Click a month: charts show its days, table shows that month across years | assumed |

**Upstream-fit**

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain | yes | Range, peak (hover, table of a month), coal, gas, recovery |
| Persona | yes | Line charts and a table |
| Task | yes | Overview, compare, browse |
| Data | yes, one gap | No fuel prices or outages abroad |

## 5. Build

| # | Decision | Source |
|---|---|---|
| P16 | D3 and the project kit; model in `src/model/q2.ts`, views in `src/charts/` | doc |

- **Build:** from `prototypes/`, `Q=q2-prices npx vite build && mv q2-prices/dist/q2-prices/app.html q2-prices/index.html && rm -r q2-prices/dist`.
- **Tests:** `node --test q2-prices/src/model/q2.test.ts`, 5 pass.
- **Checked on screenshots:** 1696 × 870 and 1280 × 720; a month clicked, hovered, and clicked again.
- **Not checked:** keyboard use, legend switches, changed data and cold-glance tests.

## 6. Open

- [ ] P6 crisis start
- [ ] P7 Jan–Aug comparison
- [ ] P10, P12–P15 figures, table, charts, drill-down

## 7. Outcome

Not settled: the user has not yet reacted to this version.

**What changed along the way** (earlier versions in `docs/.previous/`):
- labels, daily line and mean blocks: rejected;
- correlation ranking and scatters: rejected, the analysis should choose charts, not appear;
- one month's price over uncovered demand: rejected, it did not give the crisis, its range or how bad it was.

## 8. Link
