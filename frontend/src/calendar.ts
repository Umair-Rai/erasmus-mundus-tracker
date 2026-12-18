import { catalogueDates, parseDay, startOfToday, toIso } from "./dates";
import type { CatalogueEntry, Programme } from "./types";
import { catalogueKey, trackerKey } from "./wishlist";

export interface CalendarEvent {
  kind: "deadline" | "opens";
  uid: string;
  title: string;
  day: string;
  description: string;
  url: string;
  remindDays: number[];
}

const REMINDER_HOUR = 9;
const HOUR_TO_MIDNIGHT = 24 - REMINDER_HOUR;

export const fileSlug = (text: string) => text.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

function eventsFrom(key: string, name: string, opens: Date | null, deadline: Date | null, note: string, url: string, today: Date): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const caveat = "Dates come from the programme's own pages and can change. Confirm the exact closing time and time zone before applying.";
  const description = [note, caveat].filter(Boolean).join("\n\n");
  if (deadline && deadline >= today) {
    events.push({ kind: "deadline", uid: `${fileSlug(key)}-deadline@mundus`, title: `${name}: application deadline`, day: toIso(deadline), description, url, remindDays: [7, 1] });
  }
  if (opens && opens > today) {
    events.push({ kind: "opens", uid: `${fileSlug(key)}-opens@mundus`, title: `${name}: applications open`, day: toIso(opens), description, url, remindDays: [0] });
  }
  return events;
}

export function trackerEvents(p: Programme, today = startOfToday()): CalendarEvent[] {
  return eventsFrom(
    trackerKey(p),
    p.acronym ?? p.title,
    p.opens_on ? parseDay(p.opens_on) : null,
    p.deadline_on ? parseDay(p.deadline_on) : null,
    p.call_status,
    p.apply_url || p.admission_url || p.source_url,
    today,
  );
}

export function catalogueEvents(e: CatalogueEntry, today = startOfToday()): CalendarEvent[] {
  if (/^no new intake|^no emjm/i.test(e.deadline)) return [];
  const { opens, deadline } = catalogueDates(e, today);
  return eventsFrom(catalogueKey(e), e.acronym ?? e.title, opens, deadline, e.application_status, e.website_url || e.project_url, today);
}

const escapeText = (text: string) => text.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

const encoder = new TextEncoder();

// RFC 5545 limits lines to 75 octets; continuation lines start with a space. Splitting by code point keeps UTF-8 intact.
function fold(line: string): string {
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const compact = (iso: string) => iso.replaceAll("-", "");

function nextDay(iso: string) {
  const d = parseDay(iso);
  d.setDate(d.getDate() + 1);
  return toIso(d);
}

function alarm(days: number, title: string): string[] {
  const trigger = days === 0 ? `PT${REMINDER_HOUR}H` : `-P${days - 1}DT${HOUR_TO_MIDNIGHT}H`;
  const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  return ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapeText(`${title} (${when})`)}`, `TRIGGER:${trigger}`, "END:VALARM"];
}

export function dedupe(events: CalendarEvent[]): CalendarEvent[] {
  const seen = new Set<string>();
  return events.filter((event) => {
    const signature = `${event.title}|${event.day}`;
    if (seen.has(signature)) return false;
    seen.add(signature);
    return true;
  });
}

export function buildIcs(events: CalendarEvent[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mundus//Erasmus Mundus programme explorer//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const event of dedupe(events)) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(event.day)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(event.day))}`,
      `SUMMARY:${escapeText(event.title)}`,
      `DESCRIPTION:${escapeText(event.description)}`,
      ...(event.url ? [`URL:${event.url}`] : []),
      "TRANSP:TRANSPARENT",
      ...event.remindDays.flatMap((days) => alarm(days, event.title)),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadIcs(filename: string, events: CalendarEvent[]) {
  const url = URL.createObjectURL(new Blob([buildIcs(events)], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function googleCalendarUrl(event: CalendarEvent): string {
  const details = [event.description, event.url].filter(Boolean).join("\n\n");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${compact(event.day)}/${compact(nextDay(event.day))}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
