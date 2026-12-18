import type { CatalogueEntry, Programme } from "./types";

const MS_PER_DAY = 86_400_000;

export type TimingKind = "open" | "upcoming" | "closed" | "tbd";

export interface Timing {
  kind: TimingKind;
  label: string;
}

const formatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function parseDay(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export const formatDay = (iso: string) => formatter.format(parseDay(iso));

export const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const daysBetween = (later: Date, earlier: Date) => Math.round((later.getTime() - earlier.getTime()) / MS_PER_DAY);

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

export type TimingFilter = "all" | TimingKind;

export const TIMING_FILTERS: [TimingFilter, string][] = [
  ["all", "All statuses"],
  ["open", "Open"],
  ["upcoming", "Opening soon"],
  ["tbd", "Dates TBA"],
  ["closed", "Closed"],
];

function timingFrom(opens: Date | null, deadline: Date | null, today: Date, alreadyOpen: boolean): Timing {
  if (deadline && today > deadline) return { kind: "closed", label: "Closed" };

  if (opens && today < opens) {
    const days = daysBetween(opens, today);
    return { kind: "upcoming", label: days === 1 ? "Opens tomorrow" : `Opens in ${plural(days, "day")}` };
  }

  if (deadline) {
    const days = daysBetween(deadline, today);
    return { kind: "open", label: days === 0 ? "Open · last day" : `Open · ${plural(days, "day")} left` };
  }

  if (opens || alreadyOpen) return { kind: "open", label: "Open · deadline TBA" };

  return { kind: "tbd", label: "Dates TBA" };
}

export function timingOf(p: Programme, today: Date): Timing {
  if (/^closed permanently|^no 2027 intake/i.test(p.opens) || /discontinued|no new intakes/i.test(p.call_status)) return { kind: "closed", label: "Inactive" };
  return timingFrom(p.opens_on ? parseDay(p.opens_on) : null, p.deadline_on ? parseDay(p.deadline_on) : null, today, /^already open/i.test(p.opens));
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DATE_IN_TEXT = new RegExp(`(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2}) (${MONTHS.join("|")}) (\\d{4})`, "g");
const OPENS_FROM = new RegExp(`\\bfrom (\\d{4}-\\d{2}-\\d{2}|\\d{1,2} (?:${MONTHS.join("|")}) \\d{4})`);

function datesIn(text: string): Date[] {
  return [...text.matchAll(DATE_IN_TEXT)]
    .map((m) => (m[1] ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(+m[6], MONTHS.indexOf(m[5]), +m[4])))
    .sort((a, b) => a.getTime() - b.getTime());
}

/** The catalogue has no structured dates, so they are read from its deadline and application-status text. */
export function catalogueDates(e: CatalogueEntry, today: Date): { opens: Date | null; deadline: Date | null } {
  const deadlines = datesIn(e.deadline);
  const from = e.application_status.match(OPENS_FROM);
  return { opens: from ? datesIn(from[1])[0] : null, deadline: deadlines.find((d) => d >= today) ?? deadlines.at(-1) ?? null };
}

export function catalogueTimingOf(e: CatalogueEntry, today: Date): Timing {
  if (/^no new intake|^no emjm/i.test(e.deadline)) return { kind: "closed", label: "Inactive" };
  const { opens, deadline } = catalogueDates(e, today);
  return timingFrom(opens, deadline, today, false);
}

export function deadlineSortKey(p: Programme, timing: Timing): string {
  if (timing.kind === "closed") return "9999-12-31";
  return p.deadline_on ?? "9999-12-30";
}
