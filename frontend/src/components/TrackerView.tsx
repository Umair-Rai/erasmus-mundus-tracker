import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth";
import { deadlineSortKey, startOfToday, timingOf, type Timing, type TimingKind } from "../dates";
import { countriesOf, feeBand, ieltsBand, moiVerdict, pakistanVerdict, type FeeBand, type Verdict } from "../facets";
import type { Programme } from "../types";
import { STATUSES, STATUS_LABELS, trackerKey, useWishlist } from "../wishlist";
import { ProgrammeCard } from "./ProgrammeCard";
import { Dialog } from "./Dialog";
import { TrackerDetail } from "./TrackerDetail";
import { EmptyState, FilterToggle, useLayout, SearchBox, Select, Toolbar } from "./ui";

type TimingFilter = "all" | TimingKind;
type SortKey = "sheet" | "start" | "deadline" | "priority";

interface Row {
  programme: Programme;
  timing: Timing;
  haystack: string;
  pakistan: Exclude<Verdict, "unknown">;
  moi: Verdict;
  ielts: number | null;
  feeBand: FeeBand;
  countries: string[];
}

const ALL = "all";
const NO_ROUTE = "none";

const TIMING_TABS: [TimingFilter, string][] = [
  ["all", "All statuses"],
  ["open", "Open"],
  ["upcoming", "Opening soon"],
  ["tbd", "Dates TBA"],
  ["closed", "Closed"],
];

const SORT_OPTIONS: [SortKey, string][] = [
  ["sheet", "Recommended"],
  ["deadline", "Deadline"],
  ["start", "Opening date"],
  ["priority", "Priority"],
];

const MATCHERS = {
  priority: (v: string, r: Row) => String(r.programme.priority) === v,
  pakistan: (v: string, r: Row) => r.pakistan === v,
  moi: (v: string, r: Row) => r.moi === v,
  ielts: (v: string, r: Row) => (v === "unknown" ? r.ielts === null : r.ielts !== null && (v === "known" || r.ielts <= Number(v))),
  fee: (v: string, r: Row) => r.feeBand === v,
  country: (v: string, r: Row) => (v === NO_ROUTE ? r.countries.length === 0 : r.countries.includes(v)),
};
type FilterKey = keyof typeof MATCHERS;
const FILTER_KEYS = Object.keys(MATCHERS) as FilterKey[];

const FILTER_FIELDS: { key: Exclude<FilterKey, "country">; label: string; options: [string, string][] }[] = [
  { key: "pakistan", label: "Pakistan eligible", options: [["yes", "Yes"], ["verify", "Verify"], ["no", "No"]] },
  { key: "moi", label: "MOI accepted", options: [["yes", "Accepted"], ["verify", "Case by case"], ["no", "Not accepted"], ["unknown", "Not verified"]] },
  { key: "ielts", label: "IELTS needed", options: [["6.0", "Up to 6.0"], ["6.5", "Up to 6.5"], ["known", "Any published band"], ["unknown", "Not published"]] },
  { key: "fee", label: "Tuition fee", options: [["free", "No tuition"], ["low", "Up to €5,000 / yr"], ["mid", "€5,001–9,000 / yr"], ["high", "Over €9,000 / yr"], ["unknown", "Not published"]] },
  { key: "priority", label: "Priority", options: [["1", "Priority 1"], ["2", "Priority 2"], ["3", "Priority 3"]] },
];

interface Filters extends Record<FilterKey, string> {
  query: string;
  timing: TimingFilter;
  windowOnly: boolean;
  sort: SortKey;
  mine: string;
  mineStatus: string;
}

const DEFAULTS: Filters = {
  query: "",
  timing: ALL,
  windowOnly: false,
  sort: "sheet",
  mine: ALL,
  mineStatus: ALL,
  priority: ALL,
  pakistan: ALL,
  moi: ALL,
  ielts: ALL,
  fee: ALL,
  country: ALL,
};

export function TrackerView({ items, deadlines = false }: { items: Programme[]; deadlines?: boolean }) {
  const [today, setToday] = useState(startOfToday);
  const [filters, setFilters] = useState(DEFAULTS);
  const { layout, toggle } = useLayout();
  useEffect(() => {
    const timer = setInterval(() => {
      const now = startOfToday();
      setToday((date) => +date === +now ? date : now);
    }, 60000);
    return () => clearInterval(timer);
  }, []);
  const [panelOpen, setPanelOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { enabled: accountsEnabled, user } = useAuth();
  const { entries: mine } = useWishlist();

  useEffect(() => {
    if (accountsEnabled && !user) setFilters((f) => (f.mine === ALL && f.mineStatus === ALL ? f : { ...f, mine: ALL, mineStatus: ALL }));
  }, [accountsEnabled, user]);

  const set =<K extends keyof Filters>(key: K, value: Filters[K]) => setFilters((f) => ({ ...f, [key]: value }));

  const rows = useMemo<Row[]>(
    () =>
      items.filter((p) => !deadlines || (p.deadline_on && timingOf(p, today).kind !== "closed")).map((programme) => ({
        programme,
        timing: timingOf(programme, today),
        haystack: [
          programme.acronym,
          programme.title,
          programme.countries,
          programme.call_status,
          programme.stipend,
          programme.fee,
          programme.fee_note,
          programme.ielts,
          programme.moi,
          programme.gre,
          programme.pakistan_eligible,
          ...programme.suggestions,
        ]
          .join(" ")
          .toLowerCase(),
        pakistan: pakistanVerdict(programme.pakistan_eligible),
        moi: moiVerdict(programme.moi),
        ielts: ieltsBand(programme.ielts),
        feeBand: feeBand(programme),
        countries: countriesOf(programme.countries),
      })),
    [items, today, deadlines],
  );

  const counts = useMemo(() => {
    const result: Record<TimingFilter, number> = { all: rows.length, open: 0, upcoming: 0, tbd: 0, closed: 0 };
    for (const row of rows) result[row.timing.kind]++;
    return result;
  }, [rows]);

  const fields = useMemo(() => {
    const withCounts = (key: FilterKey, options: [string, string][]): [string, string][] => [
      [ALL, "Any"],
      ...options.map(([value, label]): [string, string] => [value, `${label} (${rows.filter((r) => MATCHERS[key](value, r)).length})`]),
    ];
    const countryNames = [...new Set(rows.flatMap((r) => r.countries))].sort();
    const countryOptions: [string, string][] = countryNames.map((c) => [c, c]);
    if (rows.some((r) => r.countries.length === 0)) countryOptions.push([NO_ROUTE, "Route not published"]);
    return [
      ...FILTER_FIELDS.map((f) => ({ key: f.key as FilterKey, label: f.label, options: withCounts(f.key, f.options) })),
      { key: "country" as FilterKey, label: "Study in", options: withCounts("country", countryOptions) },
    ];
  }, [rows]);

  const mineFields = useMemo<[string, string, [string, string][]][]>(() => {
    const saved = rows.filter((r) => mine[trackerKey(r.programme)]).length;
    const inStatus = (s: string) => rows.filter((r) => mine[trackerKey(r.programme)]?.status === s).length;
    return [
      ["mine", "My list", [[ALL, "Any"], ["saved", `Saved (${saved})`], ["unsaved", `Not saved (${rows.length - saved})`]]],
      ["mineStatus", "My status", [[ALL, "Any"], ...STATUSES.map((s): [string, string] => [s, `${STATUS_LABELS[s]} (${inStatus(s)})`])]],
    ];
  }, [rows, mine]);

  const visible = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const result = rows.filter((r) => {
      const entry = mine[trackerKey(r.programme)];
      return (
        (!q || r.haystack.includes(q)) &&
        (filters.timing === ALL || r.timing.kind === filters.timing) &&
        (!filters.windowOnly || r.programme.in_window) &&
        FILTER_KEYS.every((k) => filters[k] === ALL || MATCHERS[k](filters[k], r)) &&
        (filters.mine === ALL || (filters.mine === "saved") === Boolean(entry)) &&
        (filters.mineStatus === ALL || entry?.status === filters.mineStatus)
      );
    });
    if (deadlines || filters.sort === "deadline") {
      result.sort((a, b) =>
        deadlineSortKey(a.programme, a.timing).localeCompare(deadlineSortKey(b.programme, b.timing)),
      );
    } else if (filters.sort === "priority") {
      result.sort((a, b) => (a.programme.priority ?? 9) - (b.programme.priority ?? 9));
    } else if (filters.sort === "start") {
      result.sort((a, b) => (a.programme.opens_on ?? "9999-12-31").localeCompare(b.programme.opens_on ?? "9999-12-31"));
    }
    return result;
  }, [rows, filters, mine, deadlines]);

  const hasWindow = items.some((p) => p.in_window);
  const selected = rows.find((r) => r.programme.id === selectedId);
  const activeFilters =
    FILTER_KEYS.filter((k) => filters[k] !== ALL).length +
    (filters.windowOnly ? 1 : 0) +
    (filters.mine !== ALL ? 1 : 0) +
    (filters.mineStatus !== ALL ? 1 : 0);
  const dirty = (Object.keys(DEFAULTS) as (keyof Filters)[]).some((k) => filters[k] !== DEFAULTS[k]);
  const reset = () => setFilters(DEFAULTS);

  return (
    <>
      <Toolbar>
        <SearchBox value={filters.query} onChange={(v) => set("query", v)} />
        <Select label="Status" value={filters.timing} onChange={(v) => set("timing", v as TimingFilter)}
          options={TIMING_TABS.filter(([key]) => key === "all" || counts[key] > 0)
            .map(([key, label]) => [key, key === "all" ? label : `${label} (${counts[key]})`])} />
        <FilterToggle open={panelOpen} active={activeFilters} controls="filters-panel" onClick={() => setPanelOpen((o) => !o)} />
        {!deadlines && <Select label="Sort by" value={filters.sort} onChange={(v) => set("sort", v as SortKey)} options={SORT_OPTIONS} />}
        {toggle}
      </Toolbar>

      {panelOpen && (
        <div className="filters-panel" id="filters-panel">
          <div className="filters-grid">
            {(!accountsEnabled || user) && mineFields.map(([key, label, options]) => (
              <Select key={key} label={label} value={filters[key as "mine" | "mineStatus"]} onChange={(v) => set(key as "mine" | "mineStatus", v)} options={options} />
            ))}
            {fields.map((f) => (
              <Select key={f.key} label={f.label} value={filters[f.key]} onChange={(v) => set(f.key, v)} options={f.options} />
            ))}
          </div>
          {hasWindow && (
            <label className="toggle">
              <input type="checkbox" checked={filters.windowOnly} onChange={(e) => set("windowOnly", e.target.checked)} />
              Opening window from 28 Oct to 31 Dec 2026
            </label>
          )}
        </div>
      )}

      <div className={dirty || deadlines ? "results-bar" : "sr-only"} role="status">
        <p>{visible.length} of {rows.length} programmes{deadlines && " with upcoming deadlines"}</p>
        {dirty && <button className="text-button" onClick={reset}>Reset filters</button>}
      </div>

      {visible.length === 0 ? (
        <EmptyState onReset={reset} />
      ) : (
        <ul className={`programmes ${layout}`}>
          {visible.map(({ programme, timing }) => (
            <ProgrammeCard key={programme.id} item={programme} timing={timing} onOpen={() => setSelectedId(programme.id)} />
          ))}
        </ul>
      )}

      {selected && (
        <Dialog label={selected.programme.acronym ?? selected.programme.title} onClose={() => setSelectedId(null)}>
          <TrackerDetail programme={selected.programme} timing={selected.timing} />
        </Dialog>
      )}
    </>
  );
}
