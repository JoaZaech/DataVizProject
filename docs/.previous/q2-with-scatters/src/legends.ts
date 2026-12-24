// The kit draws one legend for the page. It belongs to the price chart here, so it is moved into that chart's heading.
export interface Entry { panel: string; weight: "thin" | "line" }

export function intoHeadings(entries: Entry[]) {
  const legend = document.querySelector<HTMLElement>(".k-legend")!;
  const items = Array.from(legend.children) as HTMLElement[]; // in the order of the page's legend list
  const panel = document.querySelector<HTMLElement>(`[data-panel="${entries[0].panel}"]`)!.parentElement!;
  const head = document.createElement("div");
  head.className = "q-head";
  const title = panel.firstElementChild!;
  panel.insertBefore(head, title);
  items.forEach((item, i) => { item.dataset.weight = entries[i].weight; });
  head.append(title, legend);
}
