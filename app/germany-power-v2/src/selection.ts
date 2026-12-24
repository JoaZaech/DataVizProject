// The one shared state: the tab and every lasting choice live in the URL hash, so any view can be shared as a link and
// a drill-across is just a change of tab that keeps the rest. A value equal to its default is left out.
import { createContext, useCallback, useContext, useSyncExternalStore } from "react";
import { YEARS } from "./colors";
import { syncPeriod, type Patch } from "./metrics/period";

const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  addEventListener("hashchange", f);
  return () => { listeners.delete(f); removeEventListener("hashchange", f); };
};
const snapshot = () => location.hash.slice(1);

/** Set around a pinned chart: it reads the choices it was pinned with, not the address. */
export const Frozen = createContext<string | null>(null);

/** The board's ear: the tile being touched says where its picks go. */
let picker: ((patch: Patch) => void) | null = null;
export const onBoard = (next: typeof picker) => { picker = next; };

export function setParams(patch: Patch, { push = false } = {}) {
  const p = new URLSearchParams(snapshot());
  // on the board a pick goes to the linked charts, not the address; only a move to another page goes through
  if (p.get("tab") === "findings" && !("tab" in patch)) return picker?.(patch);
  for (const [k, v] of Object.entries(syncPeriod(patch))) {
    if (v === null || v === undefined || v === "") p.delete(k);
    else p.set(k, String(v));
  }
  const url = `${location.pathname}${location.search}#${p}`;
  if (push) history.pushState(null, "", url);
  else history.replaceState(null, "", url);
  listeners.forEach((f) => f());
}

/** Goes to a page exactly as these choices left it. */
export function openParams(params: string) {
  history.pushState(null, "", `${location.pathname}${location.search}#${params}`);
  listeners.forEach((f) => f());
}

export function useSelection() {
  const frozen = useContext(Frozen);
  const live = useSyncExternalStore(subscribe, snapshot);
  const hash = frozen ?? live;
  const params = new URLSearchParams(hash);
  const get = useCallback((key: string) => new URLSearchParams(hash).get(key), [hash]);
  const year = YEARS.find((y) => y === Number(params.get("year"))) ?? null; // a link may say anything
  return {
    get, year, hash,
    tab: params.get("tab") ?? "overview",
    num: (key: string, fallback: number) => { const v = params.get(key); return v === null || !Number.isFinite(Number(v)) ? fallback : Number(v); },
    set: (key: string) => (params.get(key) ?? "").split(",").filter(Boolean),
  };
}

/** A legend entry switched: the last one still shown stays on, so a chart is never empty. */
export function toggled(hidden: string[], id: string, all: string[]): string {
  const next = hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id];
  return (next.length < all.length ? next : hidden).join(",");
}
