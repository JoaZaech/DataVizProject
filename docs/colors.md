# Project colours: Germany's electricity supply (SMARD 2021–2025)

The single colour source for all five questions. The same value has the same colour on every page. Reading rules other than colour are in [shared-encoding.md](shared-encoding.md).

| | |
|---|---|
| **Status** | draft: 5 assumptions, the O rows below (unattended run; no colour is confirmed by a user) |
| **Background** | marks sit on white panels (`--surface`) |

## What colour does in each view

| View | Colour goal | What is coloured |
|---|---|---|
| Q1 share chart | identity | Renewables (12-month), its monthly line in the lighter `#5DAE8B`, Conventional |
| Q1 generation chart and card | identity | Wind, Solar, Other renewable, Conventional |
| Q2 price | none | neutral: dearest day grey, monthly mean ink; crisis range and normal limit as lines |
| Q2 small charts | identity | Coal, Gas, Wind + solar, Nuclear, Exports in their hues; price, demand ink; neighbours grey |
| Q3 change bars and courses | identity (repeats the row name) | Nuclear, Coal, Renewables, Gas, Net imports |
| Q4 balance charts, lists and band tables | identity (direction) | Exports, Imports |
| Q4 `Analysis` | direction, source, and two plain series | gap between used and made, and traded columns: Imports or Exports hue; used and Germany’s price black; made and neighbours grey; by source: then in grey, now in the source hue (Renewables hue for water and biomass, Other grey) |
| Q5 calendar and low-day marks | magnitude (price) | amber `#F0A830` (≤ 50 €/MWh) – `#CC4B1C` (150) – `#6E0F2E` (400+); other days pale grey. An exception to “no magnitude colour” (user, 2026-12-24) |
| Q5 matrix | diverging | −1 `#2F6690`, 0 `#F4F2EF`, +1 `#C4551C`, number printed in each cell |
| Q5 controls | identity | wind slider `#3F7FB5`, solar slider `#946A00`, buttons `#2F6690` |
| Q5 gap bars, area chart, day card | identity (source) | Wind, Solar, Coal, Gas, Net imports in their hues; `Other` (biomass, hydro, nuclear, other conventional) in `#B5ABA3`; demand ink |

No view uses colour for magnitude.

## Sources and measures (`source`)

No design fills a large area with a category, so no area hex is set.

| Value | Hex | Area hex | Reason | Source |
|---|---|---|---|---|
| Renewables | `#007F5F` | — | green is the usual colour for renewable power; bluish green stays apart from coal brown for colour-blind readers better than a yellow-green | assumed |
| Wind + solar | `#A87B00` | — | sun gold; a part of Renewables that must not be read as it (Q1) | assumed |
| Coal (lignite + hard coal) | `#6B3F22` | — | brown coal | assumed |
| Gas | `#5E91C9` | — | grey-blue, the usual gas colour | assumed |
| Other conventional (Q3 stack and list) | `#B5ABA3` | — | a lighter brown-grey, apart from coal | assumed |
| Nuclear | `#9C3D8F` | — | purple, clear of the other sources | assumed |
| Conventional (nuclear, lignite, hard coal, gas, other conventional) | `#6B5B52` | — | brown-grey, near coal because coal is its largest part; its own value, darker than the context grey | assumed |
| Imports, Net imports | `#D55E00` | — | one hue for power coming in, on Q3, Q4 and Q5 | assumed |
| Exports | `#1D4E89` | — | navy: opposite of orange, and much darker than the gas blue | assumed |
| Wind | — | `#7FB2DE` | stacked area on Q1; its value is read in the card | assumed |
| Solar | — | `#E8B84A` | as Wind | assumed |
| Other renewable | — | `#8FCBAA` | a pale renewable green, as Wind | assumed |

A net-import mark keeps the Imports hue when its value is negative (Q3, Q5): there the hue names the measure, and the side of zero gives the direction. In Q4 the hue names the direction (see View overrides).

**Values with no hue of their own:** Lignite, hard coal and other conventional are not drawn apart by any design; if one is ever shown as a rest group it takes Other grey. A view that has to tell them apart adds rows here first (O3). Neighbour countries (11), years, months and the before and after windows are told apart by position and name, never by hue.

## Neutrals and fixed roles

On Q2 single days are grey and averages ink. On Q5 ink means a low day.

| Role | Hex | Where | Source |
|---|---|---|---|
| Day, no source (price) | `#7D7D7D` | Q2 dearest-day line | assumed |
| Average, no source | `#222222` | Q2 monthly price, price and demand charts | assumed |
| Highlight and low day | `#222222` | Q5 low days, the pointed and the chosen day | assumed |
| Context grey | `#949494` | not used by the current Q1 page | assumed |
| Other | `#767676` | a rest group | assumed |
| Missing data | no mark | a gap, or `–` in a figure's place | assumed |
| Highlighted area | `#EFE7E3` (`--band`) | Q4 selected year | assumed |
| Limit and zero lines | `#333333` (`--strong`) | Q1 limit line, zero lines. Window-mean segments in Q3 keep their source's hue | assumed |
| Gridline / border | `#E3DDD8` (`--grid`) | gridlines, panel borders | doc (page kit) |
| Background | `#F7F6F3` (`--bg`) | page | doc (page kit) |
| Panel | `#FFFFFF` (`--surface`) | panels, tooltip | doc (page kit) |
| Text | `#222222` headings and figures, `#555555` body, `#6B6B6B` ticks and units | all text | doc (page kit) |

## Page kit `:root`

Copy into `prototypes/kit/kit.css`. These are the kit's own values, kept. Category and neutral-mark colours go in `prototypes/shared.ts` (snippet below).

```css
:root {
  --bg: #f7f6f3; --surface: #fff; --head: #222; --text: #555; --muted: #6b6b6b;
  --grid: #e3ddd8; --line: #cfc8c2; --band: #efe7e3; --strong: #333;
}
```

## Ordered scales

Reserved: no view draws any of them today. Each is for filled cells or areas with the value readable beside them, not for lone marks (the light ends are below 3:1).

| Attribute | Type | Domain | Interpolator |
|---|---|---|---|
| `renewable_share` | sequential | 0 to 1 | `d3.interpolateLab("#F4F1EA", "#00563F")` |
| `windsolar_share`, `windsolar_load_share` | sequential | 0 to 1 | `d3.interpolateLab("#F4F1EA", "#6E5100")` |
| `gen_*`, `gen_conventional_total`, `coal_total`, `load_*`, gross flows | sequential | 0 to largest in the loaded rows | `d3.interpolateLab("#F4F1EA", <the source's hue>)`; load uses `#222222` |
| `flow_Net export`, `country_net_flow`, `net_balance_period`, `gen_change_nuclear_exit` | diverging, midpoint 0 | −m, 0, +m with m = largest absolute value | `d3.piecewise(d3.interpolateLab, ["#D55E00", "#F2F0ED", "#1D4E89"])` (imports, neutral, exports; net imports negated first; for a change, negative to positive) |
| `price_Germany/Luxembourg`, `price_∅ DE/LU neighbours`, `price_month` | diverging, midpoint 0 | smallest, 0, largest | `d3.piecewise(d3.interpolateLab, ["#1D4E89", "#F2F0ED", "#222222"])` |
| `date`, month of year | cyclic | 1 to 12 | `d3.interpolateSinebow((month - 1) / 12)` |
| episode days, day counts | sequential | 0 to largest | `d3.interpolateGreys` |

## D3 snippet

```js
export const SOURCE = d3.scaleOrdinal()
  .domain(["renewables", "windsolar", "coal", "gas", "nuclear", "conventional", "imports", "exports"])
  .range(["#007F5F", "#A87B00", "#6B3F22", "#5E91C9", "#9C3D8F", "#6B5B52", "#D55E00", "#1D4E89"])
  .unknown("#767676");

export const INK = {
  day: "#7D7D7D",       // single days of price and sum
  average: "#222222",   // monthly price, average segments
  highlight: "#222222", // chosen day or episode
  context: "#949494",   // up to the limit
  area: "#EFE7E3",      // highlighted area (--band)
  rule: "#333333",      // limit, zero (--strong)
};

export const DOT_OPACITY = 0.85; // Q5 dots; the highlighted dot is opaque and drawn last
```

Inside the kit's charts, set the colour of an SVG `text` with `style("fill", …)`: the kit's CSS overrides a `fill` attribute.

## View overrides

| View | Colour goal | What differs | Why |
|---|---|---|---|
| Q2 | identity | source hues on the small charts | same source, same hue as elsewhere |
| Q3 | identity | the grain or the window mean differs by line weight, not hue | the hue stays the source |
| Q3, Q5 net imports | identity | orange also below zero (net export) | the mark is the measure `Net imports` |
| Q4 balance charts and Net list | identity (direction) | hue follows the sign of the balance: above zero Exports navy, below zero Imports orange | the task is the flip from exporter to importer |
| Q5 price and sum | none | neutral grey dots | price has no source; the sum mixes two |

## Checks

Pairs were simulated for deuteranopia and protanopia (Machado 2009, full severity) and compared with CIEDE2000 ($\Delta E$). Contrast is WCAG against the white panel.

**Luminance contrast**

| Colour | Contrast on `--surface` | on `--band` |
|---|---|---|
| Renewables | 5.0 | 4.1 |
| Wind + solar | 3.8 | 3.1 |
| Coal | 8.9 | 7.3 |
| Gas | 3.3 | not drawn there |
| Nuclear | 6.0 | 5.0 |
| Conventional | 6.5 | 5.3 |
| Imports | 3.9 | 3.2 |
| Exports | 8.4 | 6.9 |
| Day grey | 4.1 | 3.4 |
| Ink (average, highlight) | 15.9 | 13.0 |
| Context grey | 3.0 | not drawn there |
| Text `#6B6B6B` / `#555555` / `#222222` | 5.3 / 7.5 / 15.9 | 4.4 / 6.1 / 13.0 |

- Q5 dots at opacity 0.85: price and sum 3.2, conventional 4.5, imports 3.2.
- **Below 3:1 on purpose:** the highlighted area (1.2) and gridlines (1.3) are behind the marks and carry no value. The area is repeated in the list headings (Q4). `#6B6B6B` text on the area is 4.4, so no tick or unit text sits on it (O4).

**Colour-blind pairs within one view** (smallest $\Delta E$ of the two simulations)

| View | Closest pair | $\Delta E$ | Second cue |
|---|---|---|---|
| Q1 | Renewables / context grey | 16 | separate charts with their own titles |
| Q1 | Renewables / Wind + solar | 17 | separate charts with their own titles |
| Q3 | Nuclear / Gas | 15 | every row is named |
| Q3 | Renewables / Imports | 16 | every row is named |
| Q3 | Coal / Renewables | 16 | every row is named |
| Q4 | Exports / Imports | 50 | side of zero, separate lists |
| Q5 | Conventional / day grey | 14 | separate panels with their own titles |

The Q5 highlight against the dots it sits among: contrast 3.9 to the grey price and sum dots, 2.5 to Conventional, 4.1 to Imports.

**Pairs that failed, and the fix**

| First choice | Problem | Fix |
|---|---|---|
| Wind + solar `#8A5A00` | looked like coal brown ($\Delta E$ 13 to coal) | gold `#A87B00` (24 or more) |
| A pale gold for months up to the limit | a tint light enough to read as muted fell below 3:1 | context grey `#949494` |
| A magenta `#E7298A` highlight on Q5 | the same lightness as the grey price dots and alike for colour-blind readers ($\Delta E$ 5) | ink, which needs no new hue |
| Exports `#0072B2` | read like the gas blue across pages ($\Delta E$ 12) | navy `#1D4E89` (24 or more) |

**Left standing, never in one view:** for colour-blind readers Wind + solar and Imports look alike ($\Delta E$ 2), as do Renewables and Conventional (5). Every chart that uses one names it (O5).

## Assumptions

All **assumed**.

| # | About | Question | Best guess used |
|---|---|---|---|
| O1 | category hues | Are these eight hues right, or is there a house palette (Bundesnetzagentur, SMARD) to follow? | the table above; no house palette was supplied |
| O2 | neutrals and highlight | No hue for price and the Q5 sum (grey days, ink averages), grey for context, ink for the Q5 highlight? | yes |
| O3 | values without a hue | Do wind and solar, lignite and hard coal, or the other groups ever need their own colours? | no; no design draws them apart |
| O4 | highlighted area | Is a light area under 3:1 acceptable? | yes, as a background behind marks that pass |
| O5 | pairs across pages | Is it acceptable that some values on different pages look alike to colour-blind readers? | yes; eight hues cannot all stay apart, and each chart names its series |

## Upstream-fit

| Outer block | Still served? | Evidence |
|---|---|---|
| Domain: the questions and their real needs | yes | each claim the article checks has a named hue for its source; imports keep one hue from Q3 to Q5 |
| Persona: readable in their moment of use | yes (persona **assumed**, domain O1) | at most 5 category hues on a page; every mark passes 3:1; names accompany hues |
| Task: the primary tasks, right action on the right target | yes | pop-out only where a task locates something (Q5 cases); no hue where position already answers (Q2 price) |
| Data: attribute types | yes | hue for categories only; ordered scales named for the ordered attributes, none used for a value the reader must compare |

## Related

[shared-encoding.md](shared-encoding.md), [encoding/](encoding/), [task-abstraction.md](task-abstraction.md), [data-abstraction.md](data-abstraction.md).
