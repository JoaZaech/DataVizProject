// The reader's own dashboard: every pinned chart, live, as it was pinned. Drag a title to move, a corner to resize.
// A period picked or zoomed on one linked chart, or in the title row, shows on all linked charts.
import { ArrowUpRightIcon, Link2Icon, Link2OffIcon, PinIcon } from "lucide-react";
import { useContext } from "react";
import { Responsive, useContainerWidth } from "react-grid-layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Data } from "../data";
import { figures } from "../figures";
import { bounds, periodOf, windowOf, type Patch, type Window } from "../metrics/period";
import { keyOf, type Pin } from "../metrics/pins";
import { Linked, Pins, Solo } from "../pins";
import { Frozen, onBoard, openParams } from "../selection";
import { readDef } from "./LowDays";
import { View } from "./View";

/** What sets this tile apart from another of the same chart. */
function badges(pin: Pin, shown: string, data: Data): string[] {
  const params = new URLSearchParams(shown);
  const get = (key: string) => params.get(key);
  const chosen = bounds(get);
  const period = pin.tab === "nuclear" ? null
    : chosen ? (chosen.grain === "year" ? chosen.from.slice(0, 4) : figures(data, get).period)
    : pin.tab === "trade" ? null : "All years"; // trade shows the latest year, and its titles say so
  const rule = pin.tab === "lulls" ? readDef(get) : null;
  return [period, rule && rule.mode !== "sun" ? `Wind ≤ ${rule.wind} %` : null, rule && rule.mode !== "wind" ? `Solar ≤ ${rule.sun} %` : null]
    .filter((b): b is string => !!b);
}

/** The stretch the board shows, and the tile it was picked on. */
export interface Board { window: Window; by: string | null }

const PERIOD_KEYS = ["day", "month", "months", "year"];

/** A pin's choices with the board's period in place of its own. */
function withPeriod(params: string, window: Window): string {
  const next = new URLSearchParams(params);
  for (const [k, v] of Object.entries(periodOf(window))) {
    if (v === null) next.delete(k);
    else next.set(k, v);
  }
  return next.toString();
}

export function Findings({ data, board, setBoard }: { data: Data; board: Board | null; setBoard: (b: Board | null) => void }) {
  const pins = useContext(Pins)!;
  const { width, containerRef, mounted } = useContainerWidth();
  if (!pins.list.length) return <Card className="empty-board"><PinIcon />No pinned charts</Card>;
  return (
    <div ref={containerRef}>
      {mounted && (
        <Responsive
          width={width} breakpoints={{ lg: 0 }} cols={{ lg: 12 }} rowHeight={30} margin={[12, 12]} containerPadding={[0, 0]}
          layouts={{ lg: pins.list.map((p) => ({ i: keyOf(p), x: p.x, y: p.y, w: p.w, h: p.h, minW: 3, minH: 6 })) }}
          dragConfig={{ enabled: true, handle: ".drag-head", cancel: "button" }} resizeConfig={{ enabled: true }}
          onLayoutChange={(layout) => pins.arrange(layout)}
        >
          {pins.list.map((pin) => {
            const key = keyOf(pin);
            const follows = !pin.free && pin.tab !== "nuclear"; // its two windows are part of the question
            const window = follows ? board?.window ?? null : null;
            const params = window ? withPeriod(pin.params, window) : pin.params;
            const show = (next: Window | null) => setBoard(next && { window: next, by: key });
            const pick = (patch: Patch) => { if (PERIOD_KEYS.some((k) => k in patch)) show(windowOf(patch)); };
            const listen = () => onBoard(follows ? pick : null);
            return (
            <div key={key} onPointerDownCapture={listen} onKeyDownCapture={listen}>
              <Frozen.Provider value={params}>
                <Linked.Provider value={follows ? { window, narrow: board?.by === key ? null : window, show } : null}>
                <Solo.Provider value={{
                  panel: pin.panel, badges: badges(pin, params, data),
                  actions: (
                    <>
                      {pin.tab !== "nuclear" && (
                        <Button variant={pin.free ? "ghost" : "secondary"} size="icon-sm" aria-pressed={!pin.free} aria-label="Linked to the other charts" title={pin.free ? "Link to the other charts" : "Unlink"}
                          onClick={() => pins.link(pin)}>{pin.free ? <Link2OffIcon /> : <Link2Icon />}</Button>
                      )}
                      <Button variant="ghost" size="icon-sm" aria-label="Open its page" title="Open its page" onClick={() => openParams(pin.params)}><ArrowUpRightIcon /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Unpin" title="Unpin" onClick={() => pins.toggle(pin)}><PinIcon className="fill-current" /></Button>
                    </>
                  ),
                }}>
                  <View tab={pin.tab} data={data} />
                </Solo.Provider>
                </Linked.Provider>
              </Frozen.Provider>
            </div>
            );
          })}
        </Responsive>
      )}
    </div>
  );
}
