import { useEffect, useRef, useState } from "react";
import { STATUSES, STATUS_LABELS, useWishlist, type Entry, type Status } from "../wishlist";
import { Bookmark } from "lucide-react";

const NOTES_SAVE_DELAY = 700;

function confirmRemoval(entry: Entry | undefined) {
  return !entry?.notes.trim() || window.confirm("Remove this programme from your list? Your notes for it will be deleted.");
}

export function WishlistStar({ itemKey, name }: { itemKey: string; name: string }) {
  const { entries, toggle } = useWishlist();
  const saved = Boolean(entries[itemKey]);
  const label = saved ? `Remove ${name} from my list` : `Add ${name} to my list`;
  const onClick = () => {
    if (!saved || confirmRemoval(entries[itemKey])) toggle(itemKey);
  };
  return (
    <button className="star" aria-pressed={saved} aria-label={label} title={label} onClick={onClick}>
      <Bookmark size={20} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}

function NotesEditor({ itemKey, saved }: { itemKey: string; saved: string }) {
  const { setNotes } = useWishlist();
  const [text, setText] = useState(saved);
  const latestText = useRef(text);
  const latestSaved = useRef(saved);
  latestText.current = text;
  latestSaved.current = saved;

  const flush = () => {
    if (latestText.current !== latestSaved.current) setNotes(itemKey, latestText.current);
  };

  useEffect(() => {
    if (text === saved) return;
    const timer = setTimeout(flush, NOTES_SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [text]);

  // Closing the dialog right after typing must not lose the last edit.
  useEffect(() => flush, []);

  return (
    <label className="field notes-field">
      <span>Notes <em>{text === saved ? "Saved" : "Saving…"}</em></span>
      <textarea
        value={text}
        maxLength={5000}
        rows={4}
        placeholder="Deadlines, documents to prepare, contacts, anything you want to remember…"
        onChange={(e) => setText(e.target.value)}
      />
    </label>
  );
}

export function MyPlan({ itemKey }: { itemKey: string }) {
  const { entries, error, toggle, setStatus } = useWishlist();
  const entry = entries[itemKey];
  return (
    <section className="my-plan">
      <div className="fee-head">
        <h3>My plan</h3>
        {entry && <button className="text-button" onClick={() => confirmRemoval(entry) && toggle(itemKey)}>Remove from my list</button>}
      </div>
      {!entry && <button className="button primary" onClick={() => toggle(itemKey)}>Add to my list</button>}
      {entry && (
        <>
          <label className="field">
            <span>Status</span>
            <select value={entry.status} onChange={(e) => setStatus(itemKey, e.target.value as Status)}>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </label>
          <NotesEditor itemKey={itemKey} saved={entry.notes} />
        </>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}
