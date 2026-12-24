// The five row bands both panels share. Band height follows the course panel's value span,
// so one GWh/day is the same number of pixels in every row.
export const MARGIN = { top: 10, bottom: 46 };
const GAPS = [30, 16, 16, 16]; // the first one, under the nuclear row, is wider

export interface Band { top: number; bottom: number }

export function bands(spans: number[], height: number): { rows: Band[]; perUnit: number } {
  const gaps = GAPS.slice(0, spans.length - 1);
  const free = height - MARGIN.top - MARGIN.bottom - gaps.reduce((a, b) => a + b, 0);
  const perUnit = Math.max(0, free) / spans.reduce((a, b) => a + b, 0);
  let y = MARGIN.top;
  const rows = spans.map((span, i) => {
    const top = y;
    y += span * perUnit + (gaps[i] ?? 0);
    return { top, bottom: top + span * perUnit };
  });
  return { rows, perUnit };
}
