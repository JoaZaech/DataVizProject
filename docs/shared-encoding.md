# Shared encoding contract: Germany's electricity supply (SMARD 2021–2025)

The few reading rules that hold across questions, so a reader who moves between the five pages, or sees them linked later, reads a shared attribute the same way. It holds only the attributes that appear in more than one question, and only how each one reads. Each question's chart, composition, idioms and layout are its own, decided in its own `docs/encoding/q<n>.md`. Colour is defined once in [colors.md](colors.md).

| | |
|---|---|
| **Status** | draft: 4 assumptions, the O rows below (unattended run) |

## Plain names

Titles and buttons name what is shown in a few words, never a question, a claim or a finding, and the page carries no explanatory sentences (user, 2026-12-24). A needed definition goes in the footer.

## No averages drawn over days

No period-average bar or line is laid over dots or a course (user, 2026-12-24: it hides the marks and adds nothing). A period's figure goes in a table, a label of its own or the hover.

## Shared attributes

| Attribute | Name on the page | Type | Questions | When on an axis | Direction | Unit and scale | Source |
|---|---|---|---|---|---|---|---|
| `date` | none, or `Day`, `Month`, `Year` as the grain | quantitative (ordered; cyclic within a year) | Q1–Q5 | x | left→right, oldest→newest; months Jan→Dec | calendar time or calendar periods; all loaded rows, Jan 2021 – Dec 2025 | doc (order), assumed (formats) |
| `price_Germany/Luxembourg` | `Day-ahead price` | quantitative | Q2, Q4, Q5 | y | up = dearer | €/MWh, linear, includes zero, extends below it for negative prices; each page takes its own domain | assumed |
| `coal_total` | `Coal` | quantitative | Q2, Q3 | y | up = more | GWh/day (daily mean of the period), from zero | doc (unit), assumed (name) |
| `gen_Fossil gas` | `Gas` | quantitative | Q2, Q3 | y | up = more | GWh/day, from zero; one scale with Coal where they share a frame | doc (unit), assumed (name) |
| `gen_renewable_total` | `Renewables` (includes pumped storage) | quantitative | Q1, Q3 | share: y (Q1); GWh/day: y (Q3) | up = more | share of total generation in %, or GWh/day; from zero | doc (definition), assumed (name) |
| wind + solar (`windsolar`) | `Wind + solar` (Q1); `Wind` and `Solar` apart (Q5) | quantitative | Q1, Q5 | card (Q1); header sliders, hover (Q5) | up = more | a share that always names its base: `% of generation` (Q1) or `% of grid load` (Q5) | doc (bases) |
| `flow_Net export` | `Net imports` (Q3, Q5) or `Net balance` (Q4) | quantitative, diverging | Q3, Q4, Q5 | Q3, Q5: `Net imports`, positive = import. Q4: `Net balance`, positive = export | the name says which side is positive; zero line always drawn | daily mean in GWh/day; period total in TWh | assumed (O1) |

**Formats** (assumed, O3)

| What | Reads as |
|---|---|
| Day | `26 Aug 2022` |
| Month | `Aug 2022`; `Aug` where a row or axis already gives the year |
| Year | `2022` |
| Range | `8–17 Dec 2022`, `Jan–Aug 2022`, `29 Nov – 1 Dec 2022`, `16 Apr 2022 – 15 Apr 2023` |
| Price | `€699/MWh`; whole euros; under a `€/MWh` heading a label may read `€151` |
| Daily mean energy | `GWh/day`, whole numbers, thousands separator (`1,013 GWh/day`) |
| Energy total over a period | `TWh`, one decimal |
| Share | `61.0 %`, one decimal |
| Sign | minus `−` (the kit's axis uses it); `+` on changes and balances |

The data file holds MWh per day: $\mathrm{GWh} = \mathrm{MWh} / 10^3$, $\mathrm{TWh} = \mathrm{MWh} / 10^6$.

Colour for any shared attribute: see [colors.md](colors.md). The builders write this table, the control and the colours once into `prototypes/shared.ts`, which every page imports.

## Shared controls

Only one of the four standard kit controls is used by any question. Q4 has its own tabs, `From`, `To`, `All years` and a month window on its first tab, which the kit does not offer.

| Control | Options | Default | Source |
|---|---|---|---|
| Limit | a line dragged in the chart, 0–100 % in 1-point steps | 50 % (the question's "more than half") | assumed (q1 O5) |

## Linkable dimensions

Input to the link step of `viz-prototype`, then `viz-integrate`. No question's own idioms depend on it.

| Dimension | Role when linked | Carries from → to | Source |
|---|---|---|---|
| year | selection | Q1 time range ↔ Q4 selected year → Q5 year region | assumed |
| month / time range | selection or highlight | Q1 cursor month → Q2, Q3 time axes, Q4 monthly columns | assumed |
| day | highlight | Q5 low day or episode → Q2 daily price | assumed |
| source (`Coal`, `Gas`, `Renewables`, `Net imports`) | linked highlight | Renewables: Q1 ↔ Q3; Net imports: Q3 ↔ Q4 ↔ Q5 | assumed |

## View overrides

| View | Rule | What differs | Why |
|---|---|---|---|
| Q1 | `Renewables` as a quantity | a share of generation, no GWh/day | the question asks how much of the electricity |
| Q3 | whole GWh/day | one decimal | before, after and change must visibly add up |
| Q4 | net imports positive = import | `Net balance`, positive = export; in the Net list export is to the right | the task is the flip from exporter to importer, as the domain doc defines the sign |
| Q4 | daily means in GWh/day | totals in TWh per month and per year | the task sums a period |
| Q4 | `Renewables` includes wind and solar (Q1, Q3) | the `Analysis` tab shows wind and solar apart, and `Water + biomass` for the rest | the tab compares each with 2021–2022 |
| Q4 | `Demand` (grid load) | the `Analysis` tab says `Used in Germany`, and `Made in Germany` for generation | the reader did not understand “demand” |
| Q5 | `Wind + solar` share of generation | wind and solar as separate shares of grid load | the low day is defined against load (data card D1) |

## Assumptions

All **assumed**.

| # | About | Question | Best guess used |
|---|---|---|---|
| R1 | line charts | Average, mean or reference lines over the data? | **No** (user). Data lines only. Q2 still draws window-mean segments: to be confirmed |
| O1 | net flow sign | One sign on every page, or the reading each task needs? | two named readings: `Net imports` (+ = import) on Q3 and Q5, where imports are a supply; `Net balance` (+ = export) on Q4. Orange marks the import side on all three |
| O2 | `Wind + solar` base | One base for both pages? | no; upstream docs set generation for Q1 and grid load for Q5; each names its base |
| O3 | names and formats | Are `Day-ahead price`, `GWh/day` and the formats above right for the article? | yes |
| O4 | price axis | Should the two price pages share one domain? | no; they are never side by side, and Q2 draws all days while Q5 draws low days only |

## Upstream-fit

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain: the questions and their real needs | yes | the figures the article quotes across pages carry one unit, one date format and one name |
| Persona: readable in their moment of use | yes (persona **assumed**, domain O1) | time always runs forward, price always rises upward; the one reversed sign is named differently |
| Task: the primary tasks, right action on the right target | yes | no chart, composition or idiom changed; each task's own reading is kept as an override |
| Data: attribute types, real counts, aggregate integrity | yes | units convert from the card's MWh/day; daily means and period totals are not mixed under one unit |

## Related

Each question's combination in [encoding/](encoding/); colour in [colors.md](colors.md).
