# Prototype decisions: Q2: How extreme did prices get in the 2022 crisis, what moved them, and when was it over?

First built unattended on 2026-12-24, then revised on the user's reactions. **user** = the user said it; the rest is **assumed** unless marked.

## 1. Domain situation

Lena, a journalist on the Bundesnetzagentur web team, needs the crisis: when, how bad, what moved the price, what it cost and when it ended.

| # | Decision | Source |
|---|---|---|
| P1 | One page for Q2 alone | user |
| P2 | Persona Lena; no real named person | assumed |

## 2. Data abstraction

| # | Decision | Source |
|---|---|---|
| P3 | 1826 daily rows, 2021–2025; GWh/day, €/MWh, €M/day | data |
| P4 | Money = daily energy × daily German day-ahead price | assumed |
| P5 | Crisis = months above the reader's line, ended by 3 months at or below it | assumed |
| P6 | Base = Jan–Aug 2021 (before the first month above the median day) | assumed |
| P7 | Price breakdown: demand, wind + solar, nuclear at the base's sensitivity; the rest unexplained | assumed |

## 3. Task abstraction

| # | Decision | Source |
|---|---|---|
| P8 | Overview, then detail; point at any time and read what moved its price | user |

## 4. The visualization

| # | Decision | Source |
|---|---|---|
| P9 | Draggable line with its value and share of days below; range and figures follow | user |
| P10 | Live breakdown top right, driven by every chart; wheel moves through time | user |
| P11 | Imports with their cost; money more prominent than energy | user |
| P12 | No second price chart; no peak label, mean blocks, daily five-year line or correlation views | user |
| P13 | Line starts at 75 % of days | assumed |
| P14 | Breakdown drawn as thin segments summing to the price | assumed |
| P15 | Dotted line: price from supply and demand alone | assumed |
| P16 | Five small charts: demand and wind + solar; plants; imports and exports; demand cost; trade value | assumed |

## 5. Build

| # | Decision | Source |
|---|---|---|
| P17 | D3 and the project kit (its `limit` control is the draggable line) | doc |

- **Build:** from `prototypes/`, `Q=q2-prices npx vite build && mv q2-prices/dist/q2-prices/app.html q2-prices/index.html && rm -r q2-prices/dist`.
- **Tests:** `node --test q2-prices/src/model/q2.test.ts`, 7 pass.
- **Checked on screenshots:** 1696 × 910 and 1280 wide; line dragged, month and day pointed at, wheel, month clicked, `Whole crisis`.
- **Not checked:** keyboard use, legend switches, touch, changed data and cold-glance tests.

## 6. Open

- [ ] P6 base months
- [ ] P7 breakdown method
- [ ] P13 start of the line
- [ ] P14–P16 breakdown form, dotted line, small charts

## 7. Outcome

Not settled: the user has not yet reacted to this version.

**What changed along the way** (earlier versions in `docs/.previous/`): labels, daily line and mean blocks rejected; correlation views rejected; one month's two lines rejected as not giving the crisis; the overview with a fixed range and table was "more like it", but the range was tied to one value and no cause was visible.

## 8. Link
