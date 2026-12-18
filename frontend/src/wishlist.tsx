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

const MAX_NOTES = 5000;
const KEY_PATTERN = /^[a-z]+:.{1,300}$/;
const EXPORT_APP = "mundus";

function validEntries(source: unknown): Record<string, Entry> {
  if (!source || typeof source !== "object") return {};
  return Object.fromEntries(
    Object.entries(source)
      .filter(([key, entry]) => KEY_PATTERN.test(key) && entry && STATUSES.includes(entry.status) && typeof entry.notes === "string")
      .map(([key, entry]) => [key, { status: entry.status as Status, notes: (entry.notes as string).slice(0, MAX_NOTES) }]),
  );
}

function readLocalEntries(): Record<string, Entry> {
  try {
    return validEntries(JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}"));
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
  exportJson: () => string;
  importJson: (text: string) => number;
}

const WishlistContext = createContext<WishlistValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState(readLocalEntries);
  const [error, setError] = useState("");
  const latest = useRef(entries);

  const commit = useCallback((next: Record<string, Entry>) => {
    latest.current = next;
    setEntries(next);
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
      setError("");
    } catch {
      setError("Browser storage unavailable. Changes will last for this visit only.");
    }
  }, []);

  const update = useCallback((key: string, change: (current: Entry | undefined) => Entry | null) => {
    const next = { ...latest.current };
    const result = change(next[key]);
    if (result) next[key] = result;
    else delete next[key];
    commit(next);
  }, [commit]);

  const exportJson = useCallback(
    () => JSON.stringify({ app: EXPORT_APP, version: 1, exported: new Date().toISOString(), entries: latest.current }, null, 2),
    [],
  );

  const importJson = useCallback((text: string) => {
    let parsed: { app?: unknown; entries?: unknown };
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("That file isn't valid JSON.");
    }
    if (parsed?.app !== EXPORT_APP) throw new Error("That file isn't a Mundus shortlist export.");
    const incoming = validEntries(parsed.entries);
    const count = Object.keys(incoming).length;
    if (count === 0) throw new Error("That file has no saved programmes in it.");
    commit({ ...latest.current, ...incoming });
    return count;
  }, [commit]);

  const toggle = useCallback((key: string) => update(key, (e) => (e ? null : { status: "planning", notes: "" })), [update]);
  const setStatus = useCallback((key: string, status: Status) => update(key, (e) => ({ notes: "", ...e, status })), [update]);
  const setNotes = useCallback((key: string, notes: string) => update(key, (e) => e ? { ...e, notes } : null), [update]);

  const value = useMemo(
    () => ({ entries, error, toggle, setStatus, setNotes, exportJson, importJson }),
    [entries, error, toggle, setStatus, setNotes, exportJson, importJson],
  );
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistValue {
  const value = useContext(WishlistContext);
  if (!value) throw new Error("useWishlist must be used inside WishlistProvider");
  return value;
}
