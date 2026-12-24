// The kit draws one legend per page and keeps only the last of all its entries on. The design gives each chart its own
// legend in its heading and keeps the last entry of a group on, so the kit's entries are moved there after it built them.
export interface Entry { panel: string; group: string; weight?: "thin" | "line" | "bar"; tip?: string[][] }

export function intoHeadings(entries: Entry[], tip: (rows: string[][] | null, at?: { clientX: number; clientY: number }) => void) {
  const legend = document.querySelector<HTMLElement>(".k-legend")!;
  const items = Array.from(legend.children) as HTMLElement[]; // in the order of the page's legend list
  const homes = new Map<string, HTMLElement>();
  items.forEach((item, i) => {
    const e = entries[i];
    let home = homes.get(e.panel);
    if (!home) {
      const panel = document.querySelector<HTMLElement>(`[data-panel="${e.panel}"]`)!.parentElement!;
      const head = document.createElement("div");
      head.className = "q-head";
      home = document.createElement("div");
      home.className = "k-legend";
      const title = panel.firstElementChild!;
      panel.insertBefore(head, title);
      head.append(title, home);
      // before the kit's own listener: a click on the only entry of its group that is still on does nothing
      home.addEventListener("click", (event) => {
        const hit = (event.target as Element).closest<HTMLElement>(".k-item");
        if (!hit) return;
        const on = Array.from(home!.querySelectorAll<HTMLElement>(`.k-item[data-group="${hit.dataset.group}"][aria-pressed="true"]`));
        if (on.length === 1 && on[0] === hit) event.stopPropagation();
      }, true);
      homes.set(e.panel, home);
    }
    item.dataset.group = e.group;
    if (e.weight) item.dataset.weight = e.weight;
    if (e.tip) {
      item.addEventListener("pointermove", (event) => tip(e.tip!, event));
      item.addEventListener("pointerleave", () => tip(null));
      item.addEventListener("blur", () => tip(null));
      item.addEventListener("focus", () => { if (item.matches(":focus-visible")) { const r = item.getBoundingClientRect(); tip(e.tip!, { clientX: r.left, clientY: r.top }); } });
    }
    home.append(item);
  });
  legend.remove();
}
