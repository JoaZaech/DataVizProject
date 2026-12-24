// Each tab's designed layout at 1440 × 900 (12 columns). The narrower breakpoints are derived from it.
import type { LayoutItem, ResponsiveLayouts } from "react-grid-layout";

export type TabId = "renewables" | "prices" | "nuclear" | "trade" | "analysis" | "lulls";
export const BREAKPOINTS = { lg: 1000, md: 768, sm: 0 };
export const COLS = { lg: 12, md: 8, sm: 1 };

const at = (i: string, x: number, y: number, w: number, h: number, minW = 3, minH = 5): LayoutItem => ({ i, x, y, w, h, minW, minH });

export const LAYOUTS: Record<TabId, { row: number; lg: LayoutItem[] }> = {
  renewables: { row: 30, lg: [at("chart", 0, 0, 9, 17, 6, 12), at("card", 9, 0, 3, 17, 3, 8)] },
  prices: {
    row: 28,
    lg: [at("price", 0, 0, 9, 10, 6, 8), at("facts", 9, 0, 3, 22, 3, 10), at("cover", 0, 10, 3, 6), at("plants", 3, 10, 3, 6), at("trade", 6, 10, 3, 6),
      at("cost", 0, 16, 5, 6), at("value", 5, 16, 4, 6)],
  },
  nuclear: { row: 28, lg: [at("supply", 0, 0, 12, 11, 6, 8), at("change", 0, 11, 6, 16, 5, 12), at("compare", 6, 11, 6, 8), at("countries", 6, 19, 6, 8, 5, 8)] },
  trade: { row: 30, lg: [at("yearly", 0, 0, 4, 8, 3, 6), at("monthly", 4, 0, 8, 8, 5, 6), at("imports", 0, 8, 4, 10, 3, 8), at("exports", 4, 8, 3, 10, 3, 8), at("net", 7, 8, 5, 10, 4, 8)] },
  analysis: { row: 30, lg: [at("course", 0, 0, 12, 12, 6, 10), at("balance", 0, 12, 4, 11, 3, 8), at("sources", 4, 12, 5, 11, 4, 9), at("price", 9, 12, 3, 11, 3, 8)] },
  lulls: { row: 30, lg: [at("main", 0, 0, 8, 15, 5, 10), at("side", 8, 0, 4, 15, 3, 8), at("cal", 0, 15, 12, 6, 6, 5)] },
};

/** 8 columns: two narrow neighbours of one height share a row, anything else takes it. 1 column: stacked in reading order. */
export function derived(lg: LayoutItem[]): ResponsiveLayouts {
  const order = [...lg].sort((a, b) => a.y - b.y || a.x - b.x);
  const md: LayoutItem[] = [];
  let y = 0;
  for (let i = 0; i < order.length; i++) {
    const p = order[i], q = order[i + 1];
    if (p.w < 5 && q && q.w < 5 && q.h === p.h) {
      md.push({ ...p, x: 0, y, w: 4, minW: Math.min(p.minW ?? 1, 4) }, { ...q, x: 4, y, w: 4, minW: Math.min(q.minW ?? 1, 4) });
      i++;
    } else md.push({ ...p, x: 0, y, w: 8, h: p.w < 5 ? Math.min(p.h, 16) : p.h }); // a widened side panel need not stay as tall
    y += md[md.length - 1].h;
  }
  let top = 0;
  const sm = order.map((p) => {
    const item = { ...p, x: 0, y: top, w: 1, minW: 1, h: p.w < 5 ? Math.min(p.h, 16) : Math.min(p.h, 14) };
    top += item.h;
    return item;
  });
  return { lg, md, sm };
}
