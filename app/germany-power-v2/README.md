# Germany's electricity supply

The five question pages (renewables, prices, nuclear exit, trade, low-wind days) as one application: a side menu, one shared period, an overview, and a board of charts the reader pins. SMARD data, 2021–2025.

```sh
npm install
npm run dev      # work on it
npm run build    # writes dist/index.html, which opens straight from disk
npm test         # the metric tests
```

## The data and what the figures count

Source: Bundesnetzagentur | SMARD.de. The pages state no source or method; they are here.

- Money figures are daily energy × daily day-ahead price: an estimate, not what consumers paid.
- Low-wind days show wind and solar in % of demand; the change is against non-low days within 45 days, and the correlation view uses daily change against ±15 days. Other is biomass, hydro, nuclear and the rest.
- Trade's analysis shows an average day for the chosen months in which Germany imported (all of them if none did), against the same months of 2021–22. Made minus used is not exactly what was traded. Water + biomass includes pumped storage and other renewables.

| Where | What |
|---|---|
| `src/data.ts` | the only place rows come from |
| `src/metrics/` | every figure's definition, with tests |
| `src/views/` | one file per page |
| `src/layouts.ts` | panel positions |
| `../../docs/application.md` | the plan, the research, the agreed answers, and what is still assumed |
