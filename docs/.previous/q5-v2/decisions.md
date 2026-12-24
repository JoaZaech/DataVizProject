# Prototype decisions: Q5: On days with almost no wind and sun, how expensive did power get and how much came from conventional plants or imports, and are we handling these days better in 2025 than 2021?

## 1. Domain situation

Lena, an editorial journalist on the Bundesnetzagentur web team, writes whether Germany's supply is cleaner and more secure in 2025 than before the crisis. Behind Q5 she needs to set what counts as a low day, see which supply made up for the missing wind and sun, quote the worst cases and compare years.

| P | decision | why | instead of | source |
|---|---|---|---|---|
| P1 | Build for Lena, a journalist at a desk | Persona: the domain doc's | a specialist tool. Persona: assumes statistics | assumed |

## 2. Data abstraction

One row per day, 2021–2025, 1826 rows. Model: `src/model/q5.ts`.

| P | decision | why | instead of | source |
|---|---|---|---|---|
| P2 | Wind and solar each as a share of grid load, each with a threshold the reader moves, and a rule: both, wind, solar | Task: the reader owns the definition | one combined p10 cut. Task: cannot separate low wind from low sun | user |
| P3 | Start at wind ≤ 12 %, solar ≤ 5 %, both (73 days) | Persona: a usable first view, about the lowest quarter of each | the old p10 of the sum. Data: no longer the same quantity | assumed |
| P4 | A low day is compared with days within ±45 days that are not low, at least 5 | Data integrity: season and year stay alike | all other days. Data integrity: compares winter with summer | assumed |

## 3. Task abstraction

| P | decision | why | instead of | source |
|---|---|---|---|---|
| P5 | Added: compare each source on low days with the days around, then browse a spell | Task: “what replaced it” | price, conventional and imports only. Task: hides gas against coal | user |

## 4. The visualization

| P | decision | why | instead of | source |
|---|---|---|---|---|
| P6 | Overview then drill-down, two states of one page | Overview first: then details on demand | everything in one view. Clutter: five charts and a day chart do not fit | user |
| P7 | No average bars or lines over dots | Occlusion: they hid the days they summarised | year-average segments. Occlusion | user |
| P8 | Map: a dot per day, wind × solar, two threshold lines to drag; sliders in the header do the same | Direct manipulation: the definition is visible where it cuts | sliders alone. Visibility: no view of which days move | assumed |
| P9 | Gap table: source × year, bar from zero plus number, with “gap to fill” and “filled by these” | Effectiveness: position and length on one scale; balance can be checked | stacked bars. Expressiveness: negative parts break a stack | assumed |
| P10 | Spell list: all spells under the rule, sortable by date, days, peak price; a row opens the spell | Task: locate the cases | two dearest per year. Task: the rule now changes the set | assumed |
| P11 | Calendar: a stripe per day, a row per year | Overview: season and year of low days | time series of shares. Occlusion: two series on 1826 days | assumed |
| P12 | Drill-down: stacked area by source with demand as a line, low days marked above the plot, spell ± 10 days | Familiarity: the share page's chart | bars per day. Consistency with the share page | user |
| P13 | Day card: this day, usual, change per source; follows the pointer | Precision: figures to quote | tooltip only. Visibility: nothing stays to read | assumed |
| P14 | A year header narrows list, map and calendar to that year | Task: compare years, then drill | a year control. Simplicity: one more control | assumed |

## 5. Build

| P | decision | why | instead of | source |
|---|---|---|---|---|
| P15 | D3 and the page kit, one self-contained `index.html`; charts in `src/charts/` | Consistency with the other pages | a second stack | assumed |
| P16 | The page has its own threshold sliders, year and sort buttons and arrow marks, which `build.py` warns about | Task: the kit offers one threshold only and no table header controls | stretching the kit's single limit. Task: two thresholds are needed | assumed |

**Checks run**
- `node --test q5-lulls/src/model/q5.test.ts`: 5 of 5 pass.
- Browser at 1440×860: threshold by arrow key and by drag, default thresholds, year filter, spell drill-down, Esc, rule switch; no console errors. Looked at once at 1100×700: the header wraps and the gap table scrolls sideways.
- Not checked: narrow screens, screen reader, hover on every mark, the drill-down of a very long spell.
- `gestures.json` and `benchmark/` belong to the earlier design and no longer apply.

## 6. Open

- [ ] P3 start values
- [ ] P4 comparison window
- [ ] P8 map as the definition view
- [ ] P9 gap table
- [ ] P10 spell list
- [ ] P11 calendar
- [ ] P13 day card
- [ ] P14 year header as filter

## 7. Outcome

Not settled: waiting for the user's reaction to the redesign of 2026-12-24.

**Tried and dropped:** dot panels for price, conventional, net imports and their sum with year-average segments, and a two-per-year episode table. The user found the bars over the dots confusing and asked for a definable rule, an overview with drill-down, and what made up the gap.

## 8. Link

No link page.
