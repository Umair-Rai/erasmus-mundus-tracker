import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { CatalogueEntry, Programme } from "./types";

export type Status = "planning" | "applying" | "applied" | "accepted" | "rejected";
export const STATUSES: Status[] = ["planning", "applying", "applied", "accepted", "rejected"];
export const STATUS_LABELS: Record<Status, string> = {
  planning: "Planning",
  applying: "Applying",
  applied: "Applied",
  accepted: "Accepted",
  rejected: "Rejected",
};

export interface Entry {
  status: Status;
  notes: string;
}

export const trackerKey = (p: Programme) => `${p.id.slice(0, p.id.lastIndexOf("-"))}:${p.acronym ?? p.title}`;
export const catalogueKey = (e: CatalogueEntry) => e.legacy_key || `catalogue:${e.acronym ?? ""}|${e.title}|${e.cycle}`;

const LOCAL_KEY = "mundus.shortlist.v1";

function readLocalEntries(): Record<string, Entry> {
  try {
    const stored = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
    return Object.fromEntries(Object.entries(stored).filter(([, entry]) => {
      const e = entry as Entry;
      return e && STATUSES.includes(e.status) && typeof e.notes === "string";
    })) as Record<string, Entry>;
  } catch {
    return {};
  }
}

interface WishlistValue {
  entries: Record<string, Entry>;
  error: string;
  toggle: (key: string) => void;
  setStatus: (key: string, status: Status) => void;
  setNotes: (key: string, notes: string) => void;
}

const WishlistContext = createContext<WishlistValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState(readLocalEntries);
  const [error, setError] = useState("");
  const latest = useRef(entries);

  const update = useCallback((key: string, change: (current: Entry | undefined) => Entry | null) => {
    const next = { ...latest.current };
    const result = change(next[key]);
    if (result) next[key] = result;
    else delete next[key];
    latest.current = next;
    setEntries(next);
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
      setError("");
    } catch {
      setError("Browser storage unavailable. Changes will last for this visit only.");
    }
  }, []);

  const toggle = useCallback((key: string) => update(key, (e) => (e ? null : { status: "planning", notes: "" })), [update]);
  const setStatus = useCallback((key: string, status: Status) => update(key, (e) => ({ notes: "", ...e, status })), [update]);
  const setNotes = useCallback((key: string, notes: string) => update(key, (e) => e ? { ...e, notes } : null), [update]);

  const value = useMemo(() => ({ entries, error, toggle, setStatus, setNotes }), [entries, error, toggle, setStatus, setNotes]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistValue {
  const value = useContext(WishlistContext);
  if (!value) throw new Error("useWishlist must be used inside WishlistProvider");
  return value;
}
