import { useMemo, useState } from "react";
import { TIMING_FILTERS, catalogueTimingOf, startOfToday, type TimingFilter } from "../dates";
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
  const [timing, setTiming] = useState<TimingFilter>(ALL);
  const [today] = useState(startOfToday);
  const { entries: mine } = useWishlist();

  const savedCount = useMemo(() => items.filter((e) => mine[catalogueKey(e)]).length, [items, mine]);

  const rows = useMemo(
    () => items.map((entry) => ({
      entry,
      timing: catalogueTimingOf(entry, today),
      haystack: [entry.acronym, entry.title, entry.subject, entry.countries].join(" ").toLowerCase(),
    })),
    [items, today],
  );

  const counts = useMemo(() => {
    const result: Record<TimingFilter, number> = { all: rows.length, open: 0, upcoming: 0, tbd: 0, closed: 0 };
    for (const row of rows) result[row.timing.kind]++;
    return result;
  }, [rows]);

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
        ({ entry: e, haystack, timing: t }) =>
          (!q || haystack.includes(q)) &&
          (timing === ALL || t.kind === timing) &&
          (relevance === ALL || e.relevance === relevance) &&
          (subject === ALL || e.subject === subject) &&
          (cycle === ALL || e.cycle === cycle) &&
          (saved === ALL || (saved === "saved") === Boolean(mine[catalogueKey(e)])),
      )
    if (sort === "name") matches.sort((a, b) => (a.entry.acronym ?? a.entry.title).localeCompare(b.entry.acronym ?? b.entry.title));
    if (sort === "updated") matches.sort((a, b) => b.entry.checked_on.localeCompare(a.entry.checked_on));
    return matches;
  }, [rows, query, relevance, subject, cycle, saved, mine, sort, timing]);

  const selected = rows.find((r) => r.entry.id === selectedId);

  const reset = () => {
    setSort("default");
    setTiming(ALL);
    setQuery("");
    setRelevance(ALL);
    setSubject(ALL);
    setCycle(ALL);
    setSaved(ALL);
  };

  const active = [subject, cycle, saved].filter((v) => v !== ALL).length;
  const dirty = Boolean(query || active || relevance !== ALL || timing !== ALL || sort !== "default");
  return (
    <>
      <Toolbar>
        <SearchBox value={query} onChange={setQuery} />
        <Select label="Relevance" value={relevance} onChange={setRelevance} options={options.relevance.map(([v,l]) => [v, v === ALL ? "All fields" : l])} />
        <Select label="Status" value={timing} onChange={(v) => setTiming(v as TimingFilter)}
          options={TIMING_FILTERS.filter(([key]) => key === ALL || counts[key] > 0)
            .map(([key, label]) => [key, key === ALL ? label : `${label} (${counts[key]})`])} />
        <FilterToggle open={open} active={active} controls="filters-panel" onClick={() => setOpen(!open)} />
        <Select label="Sort by" value={sort} onChange={setSort} options={[["default", "Recommended"], ["name", "Name (A–Z)"], ["updated", "Latest update"]]} />
        {toggle}
      </Toolbar>
      {open && (
        <div className="filters-panel" id="filters-panel">
          <div className="filters-grid">
            <Select label="Subject" value={subject} onChange={setSubject} options={options.subject} />
            <Select label="Source" value={cycle} onChange={setCycle} options={options.cycle} />
            <Select label="My list" value={saved} onChange={setSaved}
              options={[[ALL, "Any"], ["saved", `Saved (${savedCount})`], ["unsaved", `Not saved (${items.length - savedCount})`]]} />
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
          {visible.map(({ entry, timing: t }) => <ProgrammeCard key={entry.id} item={entry} timing={t} onOpen={() => setSelectedId(entry.id)} />)}
        </ul>
      )}
      {selected && (
        <Dialog label={selected.entry.acronym ?? selected.entry.title} onClose={() => setSelectedId(null)}>
          <CatalogueDetail entry={selected.entry} timing={selected.timing} />
        </Dialog>
      )}
    </>
  );
}
