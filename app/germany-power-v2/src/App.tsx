import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarInset, SidebarMenu,
  SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { YEARS } from "./colors";
import { csv, download } from "./download";
import { Tooltip, tip } from "./components/tooltip";
import { loadCsv, parse, type Data } from "./data";
import { figures, type FigureId } from "./figures";
import { bounds, periodOf, step, windowOf, type Patch } from "./metrics/period";
import { Pins, usePinList } from "./pins";
import { PERIOD } from "./colors";
import { setParams, useSelection } from "./selection";
import { Findings, type Board } from "./views/Findings";
import { Overview } from "./views/Overview";
import { View } from "./views/View";

// the menu: the article asks "cleaner?" and "more secure?", so the pages sit under those two
const MENU: { group?: string; pages: { id: string; name: string }[] }[] = [
  { pages: [{ id: "overview", name: "Overview" }] },
  { group: "Cleaner", pages: [{ id: "renewables", name: "Renewables" }, { id: "nuclear", name: "Nuclear exit" }] },
  { group: "Secure", pages: [{ id: "prices", name: "Prices" }, { id: "trade", name: "Trade" }, { id: "lulls", name: "Low-wind days" }] },
  { pages: [{ id: "findings", name: "Findings" }] },
];
const PAGES = MENU.flatMap((g) => g.pages);
const hasFigure = (id: string): id is FigureId => id !== "overview" && id !== "findings";

/** On a phone the menu is a drawer: a click in it (a page picked) closes it. */
function Pages({ children }: { children: ReactNode }) {
  const { setOpenMobile } = useSidebar();
  return <nav aria-label="Pages" onClick={() => setOpenMobile(false)}>{children}</nav>;
}

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; data: Data };

function useData() {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setLoad({ state: "loading" });
    loadCsv()
      .then((text) => {
        const data = parse(text);
        if (current) setLoad({ state: "ready", data });
      })
      .catch((e: unknown) => current && setLoad({ state: "error", message: e instanceof Error ? e.message : String(e) }));
    return () => { current = false; };
  }, [attempt]);
  return [load, () => setAttempt((n) => n + 1)] as const;
}

export default function App() {
  const sel = useSelection();
  const [load, retry] = useData();
  const pins = usePinList();
  const [board, setBoard] = useState<Board | null>(null);
  const tab = PAGES.some((t) => t.id === sel.tab) ? sel.tab : "overview";
  const page = PAGES.find((t) => t.id === tab)!;

  useEffect(() => { tip(null); scrollTo(0, 0); }, [tab]);

  const now = load.state === "ready" ? figures(load.data, sel.get) : null;
  // on the board the period control moves the linked charts and leaves the other pages alone
  const onPins = tab === "findings";
  const linked: Record<string, string | null> = onPins && board ? periodOf(board.window) : {};
  const get = onPins ? (k: string) => linked[k] ?? null : sel.get;
  const write = (patch: Patch) => {
    if (!onPins) return setParams(patch);
    const window = windowOf(patch);
    setBoard(window && { window, by: null });
  };
  const chosen = bounds(get);
  const still = tab === "nuclear"; // its two windows are part of the question
  const back = step(get, -1, YEARS[0], YEARS[YEARS.length - 1]), on = step(get, 1, YEARS[0], YEARS[YEARS.length - 1]);
  const everything = !!board && board.window[0] <= PERIOD[0] && board.window[1] >= PERIOD[1];
  const picked = onPins ? (everything ? "all" : chosen?.grain === "year" ? linked.year ?? "" : "") : sel.year ? String(sel.year) : chosen ? "" : "all";
  const label = load.state === "ready" ? (everything ? "All years" : figures(load.data, get).period) : "";
  const save = () => {
    if (load.state !== "ready") return;
    const { from = "", to = "9" } = chosen ?? {};
    const days = load.data.lulls.filter((d) => d.id >= from && d.id <= to);
    download(`germany-power_${days[0]?.id}_${days[days.length - 1]?.id}.csv`, csv(days));
  };

  return (
    <Pins.Provider value={pins}>
    <SidebarProvider style={{ "--sidebar-width": "13rem" } as CSSProperties}>
      <Sidebar>
        <SidebarContent>
          <Pages>
            {MENU.map((g, i) => (
              <SidebarGroup key={i}>
                {g.group && <SidebarGroupLabel>{g.group}</SidebarGroupLabel>}
                <SidebarGroupContent>
                  <SidebarMenu>
                    {g.pages.map((m) => (
                      <SidebarMenuItem key={m.id}>
                        <SidebarMenuButton className="h-auto flex-col items-start gap-0" isActive={m.id === tab} aria-current={m.id === tab ? "page" : undefined}
                          onClick={() => setParams({ tab: m.id }, { push: true })}>
                          <span>{m.name}</span>
                          {m.id === "overview" && now && <span className="text-xs text-muted-foreground">figures for {now.period}</span>}
                          {hasFigure(m.id) && now && <span className="text-xs text-muted-foreground">{now[m.id].value}</span>}
                        </SidebarMenuButton>
                        {m.id === "findings" && pins.list.length > 0 && <SidebarMenuBadge>{pins.list.length}</SidebarMenuBadge>}
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </Pages>
        </SidebarContent>
      </Sidebar>
      <SidebarInset className="min-w-0 gap-2.5 bg-transparent px-5 pt-3 pb-4">
        <header className="bar">
          <div className="flex items-center gap-2">
            <SidebarTrigger />
            <h1>{page.name}</h1>
          </div>
          <div className="period">
            {onPins && board && (
              <Button variant="secondary" size="sm" aria-label="Back to each chart's own period" onClick={() => setBoard(null)}>{label} ×</Button>
            )}
            {!onPins && chosen && chosen.grain !== "year" && !still && (
              <Button variant="secondary" size="sm" aria-label={`Back to the whole year: clear ${now?.period}`} onClick={() => setParams({ day: null, month: null, months: null })}>{now?.period} ×</Button>
            )}
            <Button variant="outline" size="sm" disabled={load.state !== "ready"} onClick={save}>Download data</Button>
            <Button variant="ghost" size="sm" aria-label="Previous period" disabled={still || !back} onClick={() => back && write(back)}>‹</Button>
            <ToggleGroup type="single" variant="outline" size="sm" className="flex-wrap" aria-label="Period" disabled={still} value={still ? "" : picked}
              onValueChange={(v) => {
                if (!v) return;
                if (onPins && v === "all") return setBoard({ window: [...PERIOD], by: null }); // every linked chart shows everything
                write({ year: v === "all" ? null : v });
              }}>
              <ToggleGroupItem value="all" className="px-3">All years</ToggleGroupItem>
              {YEARS.map((y) => <ToggleGroupItem key={y} value={String(y)} className="px-3">{y}</ToggleGroupItem>)}
            </ToggleGroup>
            <Button variant="ghost" size="sm" aria-label="Next period" disabled={still || !on} onClick={() => on && write(on)}>›</Button>
          </div>
        </header>

        {load.state === "loading" && <Skeleton className="h-[640px] w-full" />}
        {load.state === "error" && (
          <div role="alert" className="alert"><p>The data could not be read: {load.message}</p><Button onClick={retry}>Try again</Button></div>
        )}
        {load.state === "ready" && (
          <div key={tab} className="view">
            {tab === "overview" && <Overview data={load.data} />}
            <View tab={tab} data={load.data} />
            {tab === "findings" && <Findings data={load.data} board={board} setBoard={setBoard} />}
          </div>
        )}
      </SidebarInset>
      <Tooltip />
    </SidebarProvider>
    </Pins.Provider>
  );
}
