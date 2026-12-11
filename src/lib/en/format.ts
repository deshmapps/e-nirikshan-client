const REFERENCE_NOW = new Date();
import i18n from "@/i18n/i18n";

export function getActiveLanguage(): "mr" | "en" {
  const lang = i18n.resolvedLanguage || i18n.language || "en";
  return lang.startsWith("mr") ? "mr" : "en";
}

export function translateInterface(value: string, language?: "mr" | "en"): string {
  if (!value) return value;
  return i18n.t(value, { lng: language || getActiveLanguage() }) || value;
}

function locale() {
  return getActiveLanguage() === "en" ? "en-IN" : "mr-IN";
}


export function nowRef() {
  return REFERENCE_NOW;
}

export function fmtDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale(), { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(d);
}

export function fmtDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale(), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(d);
}

export function fmtTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale(), { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(d);
}

export function fmtNum(n: number | null | undefined, digits = 0) {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat(locale(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}

export function fmtCr(n: number) {
  return `₹ ${fmtNum(n, 0)} ${getActiveLanguage() === "en" ? "crore" : "कोटी"}`;
}

export function fmtPct(n: number, digits = 1) {
  return `${fmtNum(n, digits)}%`;
}

export function daysBetween(a: string | Date, b: string | Date) {
  const d1 = typeof a === "string" ? new Date(a) : a;
  const d2 = typeof b === "string" ? new Date(b) : b;
  return Math.round((d2.getTime() - d1.getTime()) / 86400000);
}

export function ageInDays(from: string | Date) {
  return daysBetween(from, REFERENCE_NOW);
}

/** Marathi relative time, e.g. "३ दिवसांपूर्वी". */
export function relTime(value: string | Date) {
  const d = typeof value === "string" ? new Date(value) : value;
  const diffMs = d.getTime() - REFERENCE_NOW.getTime();
  const abs = Math.abs(diffMs);
  const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: "auto" });
  if (abs < 3600000) return rtf.format(Math.round(diffMs / 60000), "minute");
  if (abs < 86400000) return rtf.format(Math.round(diffMs / 3600000), "hour");
  if (abs < 30 * 86400000) return rtf.format(Math.round(diffMs / 86400000), "day");
  return rtf.format(Math.round(diffMs / (30 * 86400000)), "month");
}

export const ageBuckets = [
  { key: "0-3", label: "० – ३ दिवस", min: 0, max: 3, tone: "success" },
  { key: "4-7", label: "४ – ७ दिवस", min: 4, max: 7, tone: "info" },
  { key: "8-15", label: "८ – १५ दिवस", min: 8, max: 15, tone: "warning" },
  { key: "15+", label: "१५+ दिवस", min: 16, max: 100000, tone: "danger" },
];

export function bucketOf(days: number) {
  return ageBuckets.find((b) => days >= b.min && days <= b.max) ?? ageBuckets[ageBuckets.length - 1]!;
}

export interface SlaState {
  daysLeft: number;
  overdue: boolean;
  pct: number;
  label: string;
  tone: "success" | "warning" | "danger" | "muted";
}

export function slaState(dueAt: string | null, receivedAt?: string | null, closed = false): SlaState {
  if (!dueAt) return { daysLeft: 0, overdue: false, pct: 0, label: translateInterface("लागू नाही"), tone: "muted" };
  const due = new Date(dueAt);
  const daysLeft = daysBetween(REFERENCE_NOW, due);
  const start = receivedAt ? new Date(receivedAt) : new Date(due.getTime() - 15 * 86400000);
  const totalMs = Math.max(1, due.getTime() - start.getTime());
  const usedMs = REFERENCE_NOW.getTime() - start.getTime();
  const pct = Math.min(100, Math.max(0, (usedMs / totalMs) * 100));
  if (closed) return { daysLeft, overdue: false, pct: 100, label: translateInterface("मुदतीत पूर्ण"), tone: "success" };
  if (daysLeft < 0)
    return {
      daysLeft,
      overdue: true,
      pct: 100,
      label: getActiveLanguage() === "en" ? `${fmtNum(Math.abs(daysLeft))} days overdue` : `${fmtNum(Math.abs(daysLeft))} दिवस विलंब`,
      tone: "danger",
    };
  if (daysLeft <= 2)
    return { daysLeft, overdue: false, pct, label: getActiveLanguage() === "en" ? `${fmtNum(daysLeft)} days remaining` : `${fmtNum(daysLeft)} दिवस शिल्लक`, tone: "warning" };
  return { daysLeft, overdue: false, pct, label: getActiveLanguage() === "en" ? `${fmtNum(daysLeft)} days remaining` : `${fmtNum(daysLeft)} दिवस शिल्लक`, tone: "success" };
}

export function initials(name: string) {
  return name
    .replace(/^(श्री\.|श्रीमती\.|मा\.)\s*/u, "")
    .trim()
    .slice(0, 2);
}

export function toCsv(rows: Record<string, unknown>[], headers: { key: string; label: string }[]) {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = headers.map((h) => esc(h.label)).join(",");
  const body = rows.map((r) => headers.map((h) => esc(r[h.key])).join(",")).join("\n");
  return `\uFEFF${head}\n${body}`;
}

export function fmtINR(n: number) {
  const f = (v: number, d = 2) =>
    new Intl.NumberFormat("mr-IN", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  if (n >= 10000000) return `₹ ${f(n / 10000000)} कोटी`;
  if (n >= 100000) return `₹ ${f(n / 100000)} लाख`;
  return `₹ ${new Intl.NumberFormat("mr-IN").format(n)}`;
}

export function downloadCsv(filename: string, csv: string) {
  if (typeof document === "undefined") return;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
