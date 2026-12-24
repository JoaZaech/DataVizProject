// A pinned chart: a panel of a page, with the choices it was pinned with. No imports: it runs under node --test.
/** `free`: the chart keeps its own period when the board's charts move together. */
export interface Pin { tab: string; panel: string; params: string; x: number; y: number; w: number; h: number; free?: boolean }
export type Choice = Pick<Pin, "tab" | "panel" | "params">;

/** A new pin takes half the board's 12 columns, so two sit side by side. */
const W = 6, H = 12;

/** The page's choices as a stable string: the same choices are the same pin. */
export function normalize(hash: string): string {
  const p = new URLSearchParams(hash);
  p.sort();
  return p.toString();
}

export const keyOf = (p: { tab: string; panel: string; params: string }) => `${p.tab}/${p.panel}?${p.params}`;

/** Adds the chart to the shorter of the two columns, or takes it off. */
export function toggle(pins: Pin[], choice: Choice): Pin[] {
  const key = keyOf(choice);
  if (pins.some((p) => keyOf(p) === key)) return pins.filter((p) => keyOf(p) !== key);
  const end = (x: number) => Math.max(0, ...pins.filter((p) => p.x < x + W && p.x + p.w > x).map((p) => p.y + p.h));
  const x = end(0) <= end(W) ? 0 : W;
  return [...pins, { ...choice, x, y: end(x), w: W, h: H }];
}

/** What the browser kept may be anything: only whole pins come back. */
export function read(text: string | null): Pin[] {
  try {
    const list: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(list)
      ? list.filter((p): p is Pin => !!p && ["tab", "panel", "params"].every((k) => typeof p[k] === "string") && ["x", "y", "w", "h"].every((k) => Number.isFinite(p[k])))
      : [];
  } catch { return []; }
}
