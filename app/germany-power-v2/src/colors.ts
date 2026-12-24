// docs/visualization colours (docs/colors.md): one source or direction keeps one colour on every tab.
export const VARS = {
  renewables: { label: "Renewables", color: "#007F5F" },
  windsolar: { label: "Wind + solar", color: "#A87B00" },
  coal: { label: "Coal", color: "#6B3F22" },
  gas: { label: "Gas", color: "#5E91C9" },
  nuclear: { label: "Nuclear", color: "#9C3D8F" },
  conventional: { label: "Conventional", color: "#6B5B52" },
  imports: { label: "Imports", color: "#D55E00" }, // also the "Net imports" measure, on both sides of zero
  netImports: { label: "Net imports", color: "#D55E00" },
  exports: { label: "Exports", color: "#1D4E89" },
  wind: { label: "Wind", color: "#7FB2DE" },
  solar: { label: "Solar", color: "#E8B84A" },
  otherRenewable: { label: "Other renewable", color: "#8FCBAA" },
};
export const entry = (id: keyof typeof VARS) => ({ id, ...VARS[id] }); // a legend entry

export const INK = {
  day: "#7D7D7D", // single days of price and sum
  average: "#222222", // monthly price, average segments
  highlight: "#222222", // chosen day or episode
  context: "#949494", // up to the limit
  other: "#767676",
  area: "#EFE7E3", // highlighted area (--band)
  rule: "#333333", // limit, zero (--strong)
};
export const DOT_OPACITY = 0.85;

export const PERIOD: [number, number] = [Date.UTC(2021, 0, 1), Date.UTC(2026, 0, 1)]; // time axes over the whole period
export const YEARS = [2021, 2022, 2023, 2024, 2025];
export const BASE_YEAR = 2021; // "before the crisis" (domain situation)
