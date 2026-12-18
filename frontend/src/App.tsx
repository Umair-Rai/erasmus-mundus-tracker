import { useEffect, useMemo, useState } from "react";
import { Bookmark, CalendarDays, CircleHelp, Compass, GraduationCap, RefreshCw } from "lucide-react";
import { fetchDataset, fetchDatasets } from "./api";
import { CatalogueView } from "./components/CatalogueView";
import { ThemeToggle } from "./components/ThemeToggle";
import { TrackerView } from "./components/TrackerView";
import { Dialog } from "./components/Dialog";
import { Notes } from "./components/ui";
import { ShortlistTools } from "./components/ShortlistTools";
import { catalogueEvents, trackerEvents } from "./calendar";
import { useAsync } from "./useAsync";
import { catalogueKey, trackerKey, useWishlist } from "./wishlist";
import { formatDay } from "./dates";
import type { Dataset } from "./types";

const pages = [
  { id: "direct", name: "Explore", icon: Compass, title: "Programme explorer", description: "Compare deadlines, tuition fees and entry requirements across Europe." },
  { id: "deadlines", name: "Deadlines", icon: CalendarDays, title: "Application deadlines", description: "Upcoming deadlines across both CS collections, ordered by date." },
  { id: "saved", name: "Saved", icon: Bookmark, title: "Saved programmes", description: "Review your shortlist, update application statuses and keep notes." },
];

function Guide({ close, collections }: { close: () => void; collections: Dataset[] }) {
  return (
    <Dialog label="Tracker guide" onClose={close}>
      <div className="detail guide">
        <h2>Tracker guide</h2>
        <h3>Choose a collection</h3>
        <p>Direct CS / AI focuses on computing. CS-Adjacent includes degrees that use computing in other fields. The full catalogue covers additional subjects and can include separate EU project cycles for one course.</p>
        <h3>Check the application round</h3>
        <p>Open means applications are open for the listed round. Some rounds offer only tuition waivers or self-funded places. Check each programme’s funding terms, exact closing time and time zone before applying.</p>
        <p>Priority 1 is the closest fit for a computer science graduate interested in AI. Priorities 2 and 3 indicate a less direct fit or uncertain funding. These are editorial ratings.</p>
        <h3>Compare fees and eligibility</h3>
        <p>Fees generally refer to self-funded applicants from outside the EU. Open a programme to check exceptions, sources, deadlines, English tests and whether a medium of instruction (MOI) letter is accepted.</p>
        <h3>Save your choices</h3>
        <p>Bookmarks, statuses and notes are stored in this browser on this device. Clearing site data will remove them. Each collection has its own bookmarks.</p>
        <h3>Research notes</h3>
        <p>Updates are made programme by programme. An update to a collection may cover only some entries. Always confirm details with the consortium.</p>
        {collections.map((c) => <Notes key={c.id} notes={c.notes} label={c.label} />)}
      </div>
    </Dialog>
  );
}

async function loadCollections(signal: AbortSignal) {
  const datasets = await fetchDatasets(signal);
  return Promise.all(datasets.map(({ id }) => fetchDataset(id, signal)));
}

export default function App() {
  const { data = [], loading, error } = useAsync(loadCollections, []);
  const [hash, setHash] = useState(() => location.hash.slice(1));
  const [help, setHelp] = useState(false);
  const { entries, error: saveError } = useWishlist();

  useEffect(() => {
    const onHashChange = () => {
      setHash(location.hash.slice(1));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const page = pages.find((p) => p.id === hash.split("/")[0]) ?? pages[0];
  const saved = page.id === "saved";
  const deadlines = page.id === "deadlines";
  const collections: Dataset[] = saved ? data.map((d) => d.kind === "tracker"
    ? { ...d, items: d.items.filter((p) => entries[trackerKey(p)]) }
    : { ...d, items: d.items.filter((p) => entries[catalogueKey(p)]) }) : data;
  const collection = collections.find((t) => t.id === hash.split("/").at(-1))
    ?? (saved ? collections.find((c) => c.items.length) : undefined) ?? collections[0];
  const savedCount = Object.keys(entries).length;
  const savedEvents = useMemo(() => data.flatMap((c) => c.kind === "tracker"
    ? c.items.filter((p) => entries[trackerKey(p)]).flatMap((p) => trackerEvents(p))
    : c.items.filter((e) => entries[catalogueKey(e)]).flatMap((e) => catalogueEvents(e))), [data, entries]);
  const lastCheck = data.flatMap((c) => c.kind === "tracker"
    ? c.items.map((p) => p.research_checked || p.fee_checked)
    : c.items.map((p) => p.checked_on)).filter(Boolean).sort().at(-1);

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); document.getElementById("main-content")?.focus(); }}>Skip to programmes</a>
      <header className="nav">
        <div className="wrap nav-inner">
          <a className="brand" href="#direct"><img src={import.meta.env.BASE_URL + "logo.png"} width="42" height="42" alt="" />Mundus</a>
          <nav className="pages" aria-label="Main">
            {pages.map(({ id, name, icon: Icon }) => (
              <a key={id} href={`#${id}`} aria-current={page.id === id ? "page" : undefined}>
                <Icon size={18} />{name}{id === "saved" && savedCount > 0 && <span className="number">{savedCount}</span>}
              </a>
            ))}
          </nav>
          <div className="nav-actions">
            <button className="guide-button" aria-label="Tracker guide" onClick={() => setHelp(true)}><CircleHelp size={18} /><span>Guide</span></button>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id="main-content" className="wrap container" tabIndex={-1}>
        <section className="hero">
          <div className="kicker"><GraduationCap size={19} /> Erasmus Mundus <i /> 2027 intake</div>
          <h1>{page.title}</h1>
          <p>{saved ? "Bookmarks and notes are saved on this browser only." : page.description}</p>
        </section>
        {loading && <div className="state" role="status"><span className="loader" />Loading programmes…</div>}
        {error && <p className="state error" role="alert">{error} <button className="button" onClick={() => location.reload()}>Retry</button></p>}
        {saveError && <p className="form-error" role="alert">{saveError}</p>}
        {saved && <ShortlistTools events={savedEvents} />}
        {collection && (saved && !savedCount ? (
          <div className="empty">
            <Bookmark size={30} />
            <h2>Your shortlist is empty</h2>
            <p>Use the bookmark on any programme to save it here.</p>
            <a className="button primary" href="#direct">Explore programmes</a>
          </div>
        ) : deadlines ? (
          <TrackerView items={data.flatMap((c) => c.kind === "tracker" ? c.items : [])} deadlines />
        ) : (
          <>
            <div className="collections">
              <nav className="tabs" aria-label="Programme collections">
                {collections.map((t) => <a key={t.id} href={`#${saved ? "saved/" : ""}${t.id}`} aria-current={t.id === collection.id ? "page" : undefined}>
                  {t.id === "catalogue" ? <><span className="wide">Full&nbsp;</span>Catalogue</> : t.label}<span className="number">{t.items.length}</span>
                </a>)}
              </nav>
              {lastCheck && <button className="updated" onClick={() => setHelp(true)}><RefreshCw size={13} />Last update {formatDay(lastCheck)}</button>}
            </div>
            {collection.kind === "tracker"
              ? <TrackerView key={hash} items={collection.items} />
              : <CatalogueView key={hash} items={collection.items} />}
          </>
        ))}
      </main>
      <footer className="wrap footer"><span className="footer-logo"><img src={import.meta.env.BASE_URL + "logo.png"} width="20" height="20" alt="" />Mundus · 2027 intake</span><button onClick={() => setHelp(true)}>Guide &amp; research notes</button></footer>
      {help && <Guide close={() => setHelp(false)} collections={data} />}
    </>
  );
}
