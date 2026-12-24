// The controls and keys every tab uses.
import { useContext, type ReactNode } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Solo } from "../pins";

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground">{label}</span>
      <ToggleGroup type="single" variant="outline" size="sm" value={value} aria-label={label} onValueChange={(v) => v && onChange(v as T)}>
        {options.map((o) => <ToggleGroupItem key={o.value} value={o.value} className="px-3">{o.label}</ToggleGroupItem>)}
      </ToggleGroup>
    </div>
  );
}

/** The row under the title, the same on every page: this page's settings on the left, its key on the right. */
export function PageBar({ children, aside }: { children?: ReactNode; aside?: ReactNode }) {
  if (useContext(Solo)) return null; // a pinned chart stands without its page's row
  return (
    <div className="toolbar">
      <div className="flex flex-wrap items-center gap-4">{children}</div>
      {aside && <div className="ml-auto flex flex-wrap items-start gap-5">{aside}</div>}
    </div>
  );
}

export interface Key { id: string; label: string; color: string; shape?: "box" | "line" | "dash" | "thin" }

/** A legend. With `onToggle`, every entry switches its series on and off. */
export function Legend({ items, hidden = [], onToggle }: { items: Key[]; hidden?: string[]; onToggle?: (id: string) => void }) {
  return (
    <div className="legend">
      {items.map((k) => {
        const off = hidden.includes(k.id);
        const body: ReactNode = (
          <>
            {onToggle && <i className="check" style={{ color: k.color }} />}
            {(!onToggle || (k.shape && k.shape !== "box")) && <i className={`key ${k.shape ?? "box"}`} style={{ color: k.color }} />}
            <span>{k.label}</span>
          </>
        );
        return onToggle
          ? <button type="button" key={k.id} aria-pressed={!off} onClick={() => onToggle(k.id)}>{body}</button>
          : <span key={k.id}>{body}</span>;
      })}
    </div>
  );
}
