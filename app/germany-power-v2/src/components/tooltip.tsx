// One tooltip for the app: a name or value, or rows of a small table with the heading row first.
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

type Content = { text: string | string[][]; x: number; y: number } | null;
let content: Content = null;
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => void listeners.delete(f); };

export function tip(text: string | string[][] | null, at?: { clientX: number; clientY: number }) {
  const next = text === null || !at ? null : { text, x: at.clientX, y: at.clientY };
  if (next === content) return;
  content = next;
  listeners.forEach((f) => f());
}

export function Tooltip() {
  const c = useSyncExternalStore(subscribe, () => content);
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ left: 0, top: 0 });
  useLayoutEffect(() => {
    if (!c || !ref.current) return;
    const { width, height } = ref.current.getBoundingClientRect();
    setAt({
      left: Math.max(4, Math.min(innerWidth - width - 4, c.x + 12)),
      top: c.y - height - 10 < 4 ? c.y + 16 : c.y - height - 10,
    });
  }, [c]);
  if (!c) return null;
  return (
    <div ref={ref} className="tip" style={at} role="tooltip">
      {typeof c.text === "string" ? c.text : (
        <table><tbody>{c.text.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table>
      )}
    </div>
  );
}
