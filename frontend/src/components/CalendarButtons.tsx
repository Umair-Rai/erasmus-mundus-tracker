import { CalendarPlus } from "lucide-react";
import { dedupe, downloadIcs, fileSlug, googleCalendarUrl, type CalendarEvent } from "../calendar";

export function CalendarButtons({ events, name }: { events: CalendarEvent[]; name: string }) {
  if (events.length === 0) return null;
  const deadline = events.find((e) => e.kind === "deadline");
  return (
    <section className="calendar-actions">
      <div className="links">
        <button className="button" onClick={() => downloadIcs(`mundus-${fileSlug(name)}.ics`, events)}>
          <CalendarPlus size={16} /> Add to calendar
        </button>
        {deadline && (
          <a className="button" href={googleCalendarUrl(deadline)} target="_blank" rel="noreferrer">Google Calendar ↗</a>
        )}
      </div>
      {deadline && <p className="hint">The calendar file adds the deadline with reminders 7 days and 1 day before. Check the exact closing time with the programme.</p>}
    </section>
  );
}

export function CalendarAllButton({ events, file }: { events: CalendarEvent[]; file: string }) {
  const deadlines = dedupe(events.filter((e) => e.kind === "deadline"));
  if (deadlines.length === 0) return null;
  return (
    <button className="button calendar-all" onClick={() => downloadIcs(`${file}.ics`, deadlines)}>
      <CalendarPlus size={16} /> Add {deadlines.length} deadline{deadlines.length === 1 ? "" : "s"} to calendar
    </button>
  );
}
