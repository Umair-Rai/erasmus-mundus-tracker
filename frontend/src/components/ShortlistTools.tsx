import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import type { CalendarEvent } from "../calendar";
import { useWishlist } from "../wishlist";
import { CalendarAllButton } from "./CalendarButtons";

const MAX_FILE_BYTES = 2_000_000;

export function ShortlistTools({ events }: { events: CalendarEvent[] }) {
  const { entries, exportJson, importJson } = useWishlist();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  const count = Object.keys(entries).length;
  const programmes = (n: number) => `${n} programme${n === 1 ? "" : "s"}`;

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportJson()], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `mundus-shortlist-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage({ text: `Exported ${programmes(count)}.`, failed: false });
  };

  const upload = async (file: File) => {
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error("That file is too large to be a shortlist.");
      setMessage({ text: `Imported ${programmes(importJson(await file.text()))}.`, failed: false });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Couldn't import that file.", failed: true });
    }
  };

  return (
    <div className="shortlist-tools">
      <p>Your list is stored in this browser only. Export a copy to back it up or move it to another device.</p>
      <div className="tool-buttons">
        <button className="button" onClick={download} disabled={count === 0}><Download size={16} /> Export</button>
        <button className="button" onClick={() => input.current?.click()}><Upload size={16} /> Import</button>
        <CalendarAllButton events={events} file="mundus-my-deadlines" />
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void upload(file);
          }}
        />
      </div>
      {message && <p className={message.failed ? "form-error" : "tool-note"} role={message.failed ? "alert" : "status"}>{message.text}</p>}
    </div>
  );
}
