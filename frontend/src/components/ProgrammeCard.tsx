import {
  Atom, AudioLines, Brain, BrainCircuit, Building2, CalendarDays, ChartNoAxesCombined,
  CodeXml, Cpu, Database, Earth, FlaskConical, Focus, Globe2, GraduationCap, HeartPulse,
  Languages, Leaf, Map, Microscope, Network, Orbit, Radio, Scale, ScanEye, Server,
  ShieldCheck, Sparkles, Theater, Wallet, Waves, type LucideIcon
} from "lucide-react";
import {
  AL, AR, AT, AU, BE, BG, BR, CA, CH, CL, CN, CY, CZ, DE, DK, EE, ES, FI, FR, GB, GR, HR, HU,
  IE, IL, IN, IS, IT, JP, KR, LT, LU, LV, MA, ME, MK, MT, MX, NL, NO, NZ, PL, PT, RO, RS, SE,
  SI, SK, TR, TW, UA, US, ZA
} from "country-flag-icons/react/3x2";
import { formatDay, type Timing } from "../dates";
import { countriesOf } from "../facets";
import type { CatalogueEntry, Programme } from "../types";
import { STATUS_LABELS, catalogueKey, trackerKey, useWishlist } from "../wishlist";
import { WishlistStar } from "./Account";

const flags: Record<string, typeof FR> = {
  Austria: AT, Belgium: BE, Bulgaria: BG, Croatia: HR, Cyprus: CY, Czechia: CZ, Denmark: DK, Estonia: EE, Finland: FI,
  France: FR, Germany: DE, Greece: GR, Hungary: HU, Iceland: IS, Ireland: IE, Israel: IL, Italy: IT, Latvia: LV, Lithuania: LT,
  Luxembourg: LU, Malta: MT, Netherlands: NL, Norway: NO, Poland: PL, Portugal: PT, Romania: RO, Slovakia: SK, Slovenia: SI,
  Spain: ES, Sweden: SE, Switzerland: CH, Turkey: TR, Serbia: RS, Montenegro: ME, Albania: AL, Japan: JP, Canada: CA,
  Brazil: BR, Taiwan: TW, Morocco: MA, "United Kingdom": GB, "North Macedonia": MK, China: CN, India: IN, Australia: AU,
  Mexico: MX, Chile: CL, Argentina: AR, "South Korea": KR, "New Zealand": NZ, "South Africa": ZA, Ukraine: UA, "United States": US,
};

const symbols: Record<string, [LucideIcon, string]> = {
  IPCVai: [ScanEye, "purple"], EDISS: [Server, "blue"], CoDaS: [Radio, "orange"],
  DEAI: [Database, "teal"], MULTICOM: [AudioLines, "rose"], NeuroData: [Brain, "purple"],
  CYBERSURE: [ShieldCheck, "blue"], "SITeS-JM": [Leaf, "teal"], CDE: [Earth, "orange"],
  EMILDAI: [Scale, "purple"], EMLDS: [Languages, "rose"], GeoTech: [Map, "teal"],
  CYBERUS: [ShieldCheck, "blue"], SE4GD: [CodeXml, "teal"], FAMEAIS: [Orbit, "orange"],
  EMECS: [Cpu, "purple"], CyberMACS: [Network, "blue"], BDMA: [Database, "teal"],
  "MATHS-DISC": [ChartNoAxesCombined, "orange"], S3AID: [Building2, "teal"], MICROSCOM: [Microscope, "rose"],
  EMAI: [BrainCircuit, "purple"], ChEMoinformaticsplus: [FlaskConical, "teal"], SECCLO: [ShieldCheck, "blue"],
  MAIA: [HeartPulse, "rose"], IMLEX: [Focus, "blue"], IMAGING: [ScanEye, "purple"], IFROS: [Cpu, "orange"],
  EMIMEP: [Radio, "teal"], EMINENT: [Network, "blue"], DIGICREA: [Sparkles, "rose"],
  WAVES: [Waves, "blue"], QuanTEEM: [Atom, "purple"],
};
const subjects: Record<string, [LucideIcon, string]> = {
  "Computer science": [CodeXml, "blue"], Engineering: [Cpu, "purple"], "Life sciences": [HeartPulse, "rose"],
  "Social sciences": [Globe2, "orange"], Environment: [Leaf, "teal"], Arts: [Theater, "rose"],
};
const status = { open: "Open", closed: "Closed", upcoming: "Upcoming", tbd: "Dates TBA" };

function Countries({ route }: { route: string }) {
  const names = countriesOf(route);
  const shown = names.slice(0, 3);
  const icons = shown.map((name) => flags[name]).filter(Boolean);
  return (
    <span className="countries" title={route}>
      {icons.length ? <span className="flags" aria-hidden="true">{icons.map((Flag, i) => <Flag key={i} />)}</span> : <Globe2 size={16} />}
      <span>{shown.join(", ") || "Check mobility"}</span>
      {names.length > shown.length && <small>+{names.length - shown.length}</small>}
    </span>
  );
}

function deadlineText(p: Programme | CatalogueEntry) {
  if ("deadline_on" in p && p.deadline_on) return formatDay(p.deadline_on);
  if (/^\d{4}-\d{2}-\d{2}$/.test(p.deadline)) return formatDay(p.deadline);
  if (/^Usually |^Not published|^Check |^TBA/i.test(p.deadline) || !p.deadline) return "To be announced";
  return p.deadline;
}

export function ProgrammeCard({ item: p, timing, onOpen }: {
  item: Programme | CatalogueEntry;
  timing?: Timing;
  onOpen: () => void;
}) {
  const tracker = "opens_on" in p;
  const key = tracker ? trackerKey(p) : catalogueKey(p);
  const saved = useWishlist().entries[key];
  const name = p.acronym || p.title;
  const subject = tracker ? "" : p.subject.split(" / ")[0];
  const [Symbol, color] = symbols[name] ?? subjects[subject] ?? [GraduationCap, "teal"];
  const title = p.title.replace(/^Erasmus Mundus (Joint Master Programme (on the |in )?|- )/i, "")
    .replace(/^engineering of /i, "Engineering of ");
  const fee = tracker && p.fee && p.fee !== "Not found" ? p.fee : "Check fees";
  return (
    <li className="card">
      <button className="card-body" onClick={onOpen} aria-label={`View ${name} details`}>
        <span className="card-heading">
          <span className={`symbol ${color}`}><Symbol size={24} /></span>
          <strong title={name}>{name}</strong>
        </span>
        {timing ? (
          <span className={`badge ${timing.kind}`} title={timing.label}>
            {timing.label === "Inactive" ? timing.label : status[timing.kind]}
          </span>
        ) : (
          <span className="badge source">{!tracker && p.cycle.startsWith("2026") ? "2026 selection" : "EU catalogue"}</span>
        )}
        <span className="card-title clamp" title={p.title}>{title}</span>
        <Countries route={p.countries} />
        {saved && <span className="saved-status">{STATUS_LABELS[saved.status]}</span>}
        {tracker && <span className="list-extra">
          <span>Opens</span>
          <b>{p.opens_on ? formatDay(p.opens_on) : p.opens || "TBA"}</b>
        </span>}
        <span className="card-stats">
          <span title={p.deadline}>
            <span className="stat-label"><CalendarDays size={15} />Deadline</span>
            <b className="clamp">{deadlineText(p)}</b>
          </span>
          <span title={tracker ? p.fee_detail : p.subject}>
            <span className="stat-label">{tracker ? <><Wallet size={15} />Tuition fee{p.fee_status === "unverified" && " (verify)"}</> : <><GraduationCap size={16} />Subject</>}</span>
            <b className="clamp">{tracker ? fee : subject}</b>
          </span>
        </span>
        {tracker && <span className="priority" title={`Priority ${p.priority}`}>P{p.priority}</span>}
      </button>
      <WishlistStar itemKey={key} name={name} />
    </li>
  );
}
