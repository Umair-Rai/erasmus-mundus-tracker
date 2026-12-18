import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth";
import type { CatalogueEntry } from "../types";
import { catalogueKey, useWishlist } from "../wishlist";
import { ProgrammeCard } from "./ProgrammeCard";
import { CatalogueDetail } from "./CatalogueDetail";
import { Dialog } from "./Dialog";
import { EmptyState, FilterToggle, useLayout, SearchBox, Select, Toolbar } from "./ui";

const ALL = "all";

const unique = (values: string[]): [string, string][] => [
  [ALL, "All"],
  ...[...new Set(values.filter(Boolean))].sort().map((v): [string, string] => [v, v]),
];

export function CatalogueView({ items }: { items: CatalogueEntry[] }) {
  const { layout, toggle } = useLayout();
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState("default");
  const [query, setQuery] = useState("");
  const [relevance, setRelevance] = useState(ALL);
  const [subject, setSubject] = useState(ALL);
  const [cycle, setCycle] = useState(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saved, setSaved] = useState(ALL);
  const { enabled: accountsEnabled, user } = useAuth();
  const { entries: mine } = useWishlist();

  useEffect(() => {
    if (accountsEnabled && !user) setSaved(ALL);
  }, [accountsEnabled, user]);

  const savedCount = useMemo(() => items.filter((e) => mine[catalogueKey(e)]).length, [items, mine]);

  const rows = useMemo(
    () => items.map((entry) => ({ entry, haystack: [entry.acronym, entry.title, entry.subject, entry.countries].join(" ").toLowerCase() })),
    [items],
  );

  const options = useMemo(
    () => ({
      relevance: unique(items.map((e) => e.relevance)),
      subject: unique(items.map((e) => e.subject)),
      cycle: unique(items.map((e) => e.cycle)),
    }),
    [items],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = rows
      .filter(
        ({ entry: e, haystack }) =>
          (!q || haystack.includes(q)) &&
          (relevance === ALL || e.relevance === relevance) &&
          (subject === ALL || e.subject === subject) &&
          (cycle === ALL || e.cycle === cycle) &&
          (saved === ALL || (saved === "saved") === Boolean(mine[catalogueKey(e)])),
      )
      .map((r) => r.entry);
    if (sort === "name") matches.sort((a, b) => (a.acronym ?? a.title).localeCompare(b.acronym ?? b.title));
    if (sort === "updated") matches.sort((a, b) => b.checked_on.localeCompare(a.checked_on));
    return matches;
  }, [rows, query, relevance, subject, cycle, saved, mine, sort]);

  const selected = items.find((e) => e.id === selectedId);

  const reset = () => {
    setSort("default");
    setQuery("");
    setRelevance(ALL);
    setSubject(ALL);
    setCycle(ALL);
    setSaved(ALL);
  };

  const active = [subject, cycle, saved].filter((v) => v !== ALL).length;
  const dirty = Boolean(query || active || relevance !== ALL || sort !== "default");
  return (
    <>
      <Toolbar>
        <SearchBox value={query} onChange={setQuery} />
        <Select label="Relevance" value={relevance} onChange={setRelevance} options={options.relevance.map(([v,l]) => [v, v === ALL ? "All fields" : l])} />
        <FilterToggle open={open} active={active} controls="filters-panel" onClick={() => setOpen(!open)} />
        <Select label="Sort by" value={sort} onChange={setSort} options={[["default", "Recommended"], ["name", "Name (A–Z)"], ["updated", "Latest update"]]} />
        {toggle}
      </Toolbar>
      {open && (
        <div className="filters-panel" id="filters-panel">
          <div className="filters-grid">
            <Select label="Subject" value={subject} onChange={setSubject} options={options.subject} />
            <Select label="Source" value={cycle} onChange={setCycle} options={options.cycle} />
            {(!accountsEnabled || user) && (
              <Select label="My list" value={saved} onChange={setSaved}
                options={[[ALL, "Any"], ["saved", `Saved (${savedCount})`], ["unsaved", `Not saved (${items.length - savedCount})`]]} />
            )}
          </div>
        </div>
      )}
      <div className={dirty ? "results-bar" : "sr-only"} role="status">
        <p>{visible.length} of {items.length} programmes</p>
        {dirty && <button className="text-button" onClick={reset}>Reset filters</button>}
      </div>
      {visible.length === 0 ? (
        <EmptyState onReset={reset} />
      ) : (
        <ul className={`programmes catalogue ${layout}`}>
          {visible.map((e) => <ProgrammeCard key={e.id} item={e} onOpen={() => setSelectedId(e.id)} />)}
        </ul>
      )}
      {selected && (
        <Dialog label={selected.acronym ?? selected.title} onClose={() => setSelectedId(null)}>
          <CatalogueDetail entry={selected} />
        </Dialog>
      )}
    </>
  );
}
