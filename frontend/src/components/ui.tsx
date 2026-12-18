import type { ReactNode } from "react";
import type { Timing } from "../dates";
import { useEffect, useRef, useState } from "react";
import { ArrowUpDown, ChevronDown, LayoutGrid, List, Search, SlidersHorizontal } from "lucide-react";

export function PriorityChip({ value }: { value: number | null }) {
  if (value === null) return <span className="muted">—</span>;
  return (
    <span className={`chip p${value}`} title={`Priority ${value}`}>
      P{value}
    </span>
  );
}

export function RelevanceChip({ value }: { value: string }) {
  const kind = value.startsWith("Direct") ? "direct" : value.startsWith("Adjacent") ? "adjacent" : "other";
  return <span className={`chip relevance ${kind}`}>{value}</span>;
}

export function TimingChip({ timing }: { timing: Timing }) {
  return <span className={`chip timing ${timing.kind}`}>{timing.label}</span>;
}

export function Fact({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd>
        <Linkified text={value} />
      </dd>
    </div>
  );
}

const URL_PATTERN = /(https?:\/\/[^\s)]+)/g;

export function Linkified({ text }: { text: string }) {
  const parts = text.split(URL_PATTERN);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={part} target="_blank" rel="noreferrer">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}

export function LinkButtons({ links }: { links: [string, string][] }) {
  const byUrl = new Map<string, string[]>();
  for (const [label, url] of links) {
    if (/^https?:\/\//.test(url)) byUrl.set(url, [...(byUrl.get(url) ?? []), label]);
  }
  if (byUrl.size === 0) return null;
  return (
    <div className="links">
      {[...byUrl].map(([url, labels], i) => (
        <a key={url} className={i === 0 ? "button primary" : "button"} href={url} target="_blank" rel="noreferrer">
          {labels.join(" / ")} ↗
        </a>
      ))}
    </div>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="toolbar">{children}</div>;
}

export function FilterToggle({ open, active, controls, onClick }: { open: boolean; active: number; controls: string; onClick: () => void }) {
  return (
    <button className="filter-toggle" aria-expanded={open} aria-controls={controls} onClick={onClick}>
      <SlidersHorizontal size={16} /> Filters
      {active > 0 && <span className="filter-badge" aria-label={`${active} active`}>{active}</span>}
    </button>
  );
}

export function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focusSearch = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      if ((e.target as HTMLElement).closest("input,textarea,select,[contenteditable]")) return;
      e.preventDefault();
      search.current?.focus();
    };
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);
  return (
    <div className="search-wrap">
      <Search size={18} />
      <input ref={search} className="search" type="search" placeholder="Search programmes or countries…"
        value={value} onChange={(e) => onChange(e.target.value)} aria-label="Search programmes or countries" />
      {!value && <kbd>/</kbd>}
    </div>
  );
}

export function useLayout() {
  const [layout, setLayout] = useState(() => {
    try { return localStorage.getItem("layout") === "list" ? "list" : "grid"; }
    catch { return "grid"; }
  });
  const toggle = (
    <div className="layouts" role="group" aria-label="Programme layout">
      {(["grid", "list"] as const).map((key) => (
        <button key={key} title={key === "grid" ? "Grid view" : "List view"} aria-pressed={layout === key}
          onClick={() => {
            setLayout(key);
            try { localStorage.setItem("layout", key); } catch { /* use in-memory state */ }
          }}>
          {key === "grid" ? <LayoutGrid size={18} /> : <List size={19} />}
        </button>
      ))}
    </div>
  );
  return { layout, toggle };
}

interface SelectProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [value: string, label: string][];
}

export function Select({ label, value, onChange, options }: SelectProps) {
  return (
    <label className={`select ${label === "Sort by" ? "sort" : ""}`}>
      {label === "Sort by" && <ArrowUpDown size={16} />}
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  );
}

export function Notes({ notes, label }: { label: string; notes: { label: string; text: string }[] }) {
  if (notes.length === 0) return null;
  return (
    <details className="notes">
      <summary>{label} ({notes.length})</summary>
      <dl>
        {notes.map((n) => (
          <div key={n.label}>
            <dt>{n.label}</dt>
            <dd>
              <Linkified text={n.text} />
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function EmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="empty">
      <p>No programmes match your filters.</p>
      <button className="button" onClick={onReset}>
        Clear filters
      </button>
    </div>
  );
}
