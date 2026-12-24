// One page's grid: panels on 12 columns in their designed places. Every panel can be pinned to the reader's board,
// which draws it again through the same component.
import { PinIcon } from "lucide-react";
import { useContext, type ReactNode } from "react";
import { Responsive, useContainerWidth } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BREAKPOINTS, COLS, LAYOUTS, derived, type TabId } from "../layouts";
import { normalize } from "../metrics/pins";
import { Pins, Solo } from "../pins";
import { useSelection } from "../selection";

/** `legend` is shown only on the board, where the page's row of keys is not there. */
export interface Panel { id: string; title: ReactNode; unit?: ReactNode; body: ReactNode; tools?: ReactNode; legend?: ReactNode }

const heading = (p: Panel) => <h2>{p.title}{p.unit && <span className="unit">{p.unit}</span>}</h2>;

export function Grid({ tab, panels }: { tab: TabId; panels: Panel[] }) {
  const solo = useContext(Solo), pins = useContext(Pins)!;
  const sel = useSelection();
  const { width, containerRef, mounted } = useContainerWidth();

  if (solo) {
    const p = panels.find((p) => p.id === solo.panel);
    return p ? (
      <Card data-panel={p.id} className="panel h-full">
        <header className="drag-head">
          <div className="flex flex-wrap items-center gap-2">{heading(p)}{solo.badges.map((b) => <Badge key={b} variant="secondary">{b}</Badge>)}</div>
          <div className="flex items-center gap-1">{p.tools}{solo.actions}</div>
        </header>
        {p.legend}
        <div className="body">{p.body}</div>
      </Card>
    ) : null;
  }

  return (
    <div ref={containerRef}>
      {mounted && (
        <Responsive
          width={width} breakpoints={BREAKPOINTS} cols={COLS} layouts={derived(LAYOUTS[tab].lg)} rowHeight={LAYOUTS[tab].row} margin={[12, 12]} containerPadding={[0, 0]}
          dragConfig={{ enabled: false }} resizeConfig={{ enabled: false }}
        >
          {panels.map((p) => {
            const choice = { tab: sel.tab, panel: p.id, params: normalize(sel.hash) };
            const on = pins.has(choice);
            const label = `${on ? "Unpin" : "Pin"}${typeof p.title === "string" ? ` ${p.title}` : ""}`;
            return (
              <Card key={p.id} data-panel={p.id} className="panel">
                <header>
                  {heading(p)}
                  <div className="flex items-center gap-1">
                    {p.tools}
                    <Button variant={on ? "secondary" : "ghost"} size="icon-sm" aria-pressed={on} aria-label={label} title={label} onClick={() => pins.toggle(choice)}>
                      <PinIcon className={on ? "fill-current" : undefined} />
                    </Button>
                  </div>
                </header>
                <div className="body">{p.body}</div>
              </Card>
            );
          })}
        </Responsive>
      )}
    </div>
  );
}
