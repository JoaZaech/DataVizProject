// The charts the reader pins, kept in this browser, and the two contexts a pinned chart is drawn through.
import { createContext, useState, type ReactNode } from "react";
import { keyOf, read, toggle, type Choice, type Pin } from "./metrics/pins";
import type { Window } from "./metrics/period";

const KEY = "germany-power:pins";

export function usePinList() {
  const [list, setList] = useState<Pin[]>(() => {
    try { return read(localStorage.getItem(KEY)); } catch { return []; }
  });
  const save = (next: Pin[]) => {
    setList(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage is off: the board lasts until reload */ }
  };
  return {
    list,
    has: (c: Choice) => list.some((p) => keyOf(p) === keyOf(c)),
    toggle: (c: Choice) => save(toggle(list, c)),
    link: (pin: Pin) => save(list.map((p) => (keyOf(p) === keyOf(pin) ? { ...p, free: !p.free } : p))),
    /** The board was dragged or resized. */
    arrange: (layout: readonly { i: string; x: number; y: number; w: number; h: number }[]) => {
      const next = list.map((p) => {
        const l = layout.find((l) => l.i === keyOf(p));
        return l ? { ...p, x: l.x, y: l.y, w: l.w, h: l.h } : p;
      });
      if (next.some((p, i) => p.x !== list[i].x || p.y !== list[i].y || p.w !== list[i].w || p.h !== list[i].h)) save(next);
    },
  };
}

export const Pins = createContext<ReturnType<typeof usePinList> | null>(null);

/** Set inside a tile of the board: the page draws only this panel. */
export const Solo = createContext<{ panel: string; badges: string[]; actions: ReactNode } | null>(null);

/** Set around a linked tile. `window` is the stretch the board shows; `narrow` is the same, or null on the tile the
 * pick was made on, which keeps its whole course so another pick can be made there. */
export const Linked = createContext<{ window: Window | null; narrow: Window | null; show: (w: Window | null) => void } | null>(null);
