# Prototype decisions: Q1: How much of Germany's electricity comes from renewables now compared to 2021, and in which months did wind and solar produce more than half of our power?

## 1. Domain situation

Lena, a journalist on the Bundesnetzagentur web team (assumed), checks claims about renewable shares and picks example months. The page must show her the rise of the renewable share from 2021 to 2025 and how many months wind + solar passed half (8, none before 2023).

| # | Decision | Why | Instead of | Source |
|---|---|---|---|---|
| P1 | Answers Q1 only | Task: one question per page, so every mark on it helps answer that one. | One dashboard for all questions. Task: Lena would have to find the relevant panel first | doc |

## 2. Data abstraction

| # | Decision | Why | Instead of | Source |
|---|---|---|---|---|
| P2 | Sums of the daily rows per month, full week or day; their shares are ratios of sums (domain D2) | Integrity: a period's share is its renewable TWh over its total TWh, so a low-output day cannot weigh as much as a high one. | Averaging daily percentages. Integrity: the figure would not equal the energy actually produced | doc |
| P3 | Renewables include pumped storage (domain D1) | Integrity: one definition of renewable everywhere, so lines, card and counts agree. Cost: pumped storage returns stored power, so the share is higher than a definition without it | Leaving pumped storage out. Integrity: also defensible, but it would disagree with the project's definition | doc |
| P4 | An empty value or missing column stops the page; it never counts as zero | Integrity: a gap drawn as zero would look like a real collapse in generation. | Filling with zero or skipping the row silently. Integrity: the chart would show something that did not happen | assumed |
| P18 | 12-month mean = mean of the last 12 monthly shares (data card), of fewer months in 2021 | Integrity: the same figure as the data card's rolling column. Cost: each month weighs the same whatever its output, it differs from the yearly shares people quote (43.5 % and 61.1 %), and early 2021 averages fewer than 12 months | Energy-weighted 12-month share. Integrity: it matches the yearly figures, so it is the safer number to quote | assumed |
| P33 | Unticking Wind, Solar or Other renewable recalculates lines, 12-month means, card and month counts as shown renewables ÷ (shown renewables + conventional); the unit and line names follow | Task: one or two sources are compared head to head with conventional. Integrity: the two shares still add to 100 %. Cost: these are not shares of all generation, so with a source unticked the wind + solar count is not Q1's answer (26 months without Other renewable, 8 with all ticked) | Keeping total generation as the base. Task: conventional would not move and the two would not add to 100 %, though each figure would stay a true share of generation | user |

## 3. Task abstraction

| # | Decision | Why | Instead of | Source |
|---|---|---|---|---|
| P5 | Compare 2021 with 2025 and read the trend of the renewable share | Task: comparing two years and reading a trend both need the whole 2021 to 2025 course. Effectiveness: time on one shared horizontal axis. | Two figures for 2021 and 2025. Task: a comparison without the path between them shows no trend | doc |
| P6 | Locate the months with wind + solar over half | Task: the question asks which months, so each month must be findable, not only counted. | A count alone. Task: it says 8, not which 8 | doc |

## 4. The visualization

| # | Decision | Why | Instead of | Source |
|---|---|---|---|---|
| P7 | One main view of the renewable share, monthly when zoomed out | Effectiveness: the share is a position on one % axis, the most precisely read channel, so 2021 against 2025 is a height difference. Expressiveness: a share is ordered, and height shows order. | Stacked TWh areas only. Weber: the share would be judged from thick bands with no common baseline, so small changes vanish | user |
| P8 | Zoomable axes | Overview: the five years read first, and a month or week can be opened without a second page. | Fixed axes. Weber: a few days inside five years are too small to tell apart | user |
| P9 | One cursor across both plots | Linked views: one cursor picks the same period in share and TWh. Eyes over memory: a high share is checked against output without carrying a date across. | A tooltip per plot. Eyes over memory: the reader holds one value while looking for the other | user |
| P10 | Draggable threshold, starting at 50 %, on the renewable share | Task: 'more than half' becomes above or below a line. Pop-out: the tinted region above it is seen before anything is read. Cost: the line it cuts is all renewables, so the wind + solar months are counted in the card but cannot be seen on the chart | A wind + solar line against the same limit. Task: the 8 months would be visible directly; this is the stronger option | user |
| P11 | Card at the top right with a spark bar and figures | Details on demand: exact figures for one period sit beside the chart. Stevens: the spark bar shows the mix as lengths, which are read almost truly. | A tooltip at the cursor. Task: it would cover the lines being read | user |
| P12 | 12-month renewable and conventional lines, lower TWh plot and legend, as in the user's screenshot | Task: the thick 12-month line removes the seasonal swing, so the trend reads at a glance. Gestalt similarity: thick and thin green are read as one measure, brown as the other. Superimpose: both share one % axis, so their crossing is seen. | Monthly line alone. Task: summer and winter swings hide the rise | user |
| P19 | One box: share plot directly on the TWh plot, no gap, own y scales, one time axis | Eyes over memory: share and TWh share one horizontal position, so a date lines up by itself. Gestalt proximity: with no gap the two read as one picture of the same dates. Cost: two y scales stacked with no gap can read as one | Two separate boxes. Eyes over memory: the eye has to find the same date on two time axes | user |
| P20 | 12-month mean over the whole range | Task: the trend needs a smoothed line across every year compared. Cost: before Dec 2021 it averages fewer than 12 months, so its start is less smoothed than the rest | Start the line at Dec 2021. Integrity: every point would average a full 12 months, but 2021, the year compared, would have no trend | user |
| P21 | No value labels and no month marks on the chart | Details on demand: with no labels the lines keep their shape and the figures sit in the card. Cost: quoting a number needs a hover, and a screenshot carries none | Labels on the latest and peak values. Task: quicker to quote, but text sits on the lines | user |
| P22 | Drag an area to zoom; months, weeks, days by the visible span (550 and 92 days; 31 days at most zoom) | Semantic zoom: a mark stands for a month, week or day depending on the span, so there are never too many to tell apart. | Days at every zoom. Task: about 1,800 points across five years read as noise | user (thresholds assumed) |
| P23 | Scroll zooms and pans; − and + buttons; "Reset zoom", double-click and keys | Overview: zoom and filter start from the overview and can always return to it. Task: visible buttons mean the gesture does not have to be discovered. | Drag only. Task: hidden, and no way to pan | user (buttons, name), assumed (rest) |
| P28 | One share range for every zoom, from the lowest and highest day of the ticked sources (10–90 % with all ticked), so time zoom never stretches the lines | Integrity: one share range at every zoom, so the same slope means the same change. Cost: monthly values use only part of the height, so differences look flatter | Rescale to each window. Integrity: small wiggles would look like large swings | user (how: assumed) |
| P29 | Navigator under the dates: the whole period with a window to slide or resize | Overview: the zoomed window stays visible inside the whole period. Gestalt enclosure: the window frame marks which part is shown. Cost: a third way to do the same zoom, and it takes height | Slide the window on the TWh plot itself. Task: saves the strip, but the drag clashes with the cursor | user (form: assumed) |
| P24 | No gap at the sides: the first and last value are held to the ends of the data | Expressiveness: the plot spans exactly the period, with no blank margin that looks like missing data. Cost: the held ends draw values nobody measured | End at the first and last period centres. Integrity: small gaps, but nothing drawn that was not measured | user (how: assumed) |
| P25 | Smooth lines and areas, monotone, through every value | Gestalt continuity: a smooth path is followed as one series. Integrity: a monotone curve never invents a higher peak. Cost: it suggests values between periods that do not exist | Straight segments. Integrity: every vertex is a real value, at the price of a jagged path | user |
| P26 | Share plot about four fifths of the height, TWh plot one fifth; no grain label | Task: the question is about share, so it gets the height. Weber: more height per percent makes small share differences visible. Cost: the small TWh layers are hard to judge in one fifth | Equal heights. Task: the share, which is the answer, would lose resolution | user |
| P27 | The limit's value is a draggable button on the share axis | Task: the handle looks draggable. Gestalt proximity: it sits on the axis, beside the value it sets. | A slider elsewhere. Gestalt proximity: the value would be set far from the line it moves | user |
| P15 | Project colours; short title naming Germany; no question headline or caption | Expressiveness: hue names the source and implies no order. Gestalt similarity: one source keeps one colour on every page. | A question headline and caption. Task: words compete with the marks | assumed |
| P30 | Card: a section of its own for the 12-month means of renewables and conventional, named with their last month | Gestalt enclosure: a section of its own stops the 12-month means being read as the figures of the period under the cursor. | An extra row under the period's figures. Gestalt proximity: it was read as belonging to conventional | user |
| P31 | A dot on each share line at the cursor; no values written on the chart (P21) | Gestalt similarity: each dot has its line's colour, the same as its row in the card. Linked views: the dot marks which point the card is reading. | Values written at the cursor. Task: they collide where lines are close | assumed |
| P32 | Card: renewables and conventional together (they add to 100 %), then the renewables by source; no wind + solar figure for the period | Gestalt proximity: renewables and conventional stand together, so they read as parts of 100 %. Cost: a period's wind + solar share means adding two rows, and that is half of the question | A wind + solar row in the period figures. Task: answers the question directly, but overlaps the source rows | user |

**Upstream fit:** domain partly (the card's 12-month means are not the energy-weighted yearly shares); persona yes (assumed); task partly (wind + solar months are found by cursor, P21, adding the two percentages, P32); data yes.

## 5. Build

| # | Decision | Why | Instead of | Source |
|---|---|---|---|---|
| P16 | Shared page kit for the share axis, threshold and legend; own time zoom; `src/model/q1.ts`, one `src/main.ts` | Task: shared axis, threshold and legend behave the same on every page, so the reader learns them once. | Controls written per page. Task: each page would have to be learned again | assumed |

Checks: 7 model tests pass, type check clean; hover, drag zoom to weeks and days, zoom buttons, navigator slide and resize, "Reset zoom" and threshold drag driven in Brave with no errors; screenshots at 1440×800 and 1000×620. No cold glance or live-page probe was run on this version.

## 6. Open

- [ ] P18 mean of monthly shares, or the energy-weighted 12-month share (43.5 % in 2021, 61.1 % in 2025)?
- [ ] P22 grain thresholds, and one month as the closest zoom
- [ ] P29 a separate navigator strip, or the window on the TWh plot itself?

## 7. Outcome

Fourth rework on the user's review; not yet reviewed by them. Added on their request: the legend's source switches now recalculate the upper plot and card, not only the area chart (P33). Dropped on their word: an unnamed 12-month mean row under the conventional figures, which read as conventional's; the period's wind + solar row. Dropped on their word: gold month marks, value labels on the chart, two separate boxes, a 12-month line that began in Dec 2021.

## 8. Link

Not linked. The earlier link page was unfinished and built on the old Q1 charts; it was moved out of the project.
