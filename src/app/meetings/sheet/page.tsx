"use client";
import { Fragment, useMemo, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Download, FileText, Printer, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/en/primitives";
import { downloadCsv, fmtDate, fmtNum, fmtTime, toCsv } from "@/lib/en/format";
import { apiClient } from "@/lib/axios";
import { auditCtx } from "@/lib/en/auth";
import { logExport } from "@/lib/en/services";

const MEETING_STATUSES = ["नियोजित", "पुष्टी", "सुरू", "पूर्ण", "स्थगित", "रद्द"];
const REFERENCE_NOW = new Date();
function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const MR_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
function mrNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => MR_DIGITS[Number(d)]!);
}

const MR_WEEKDAYS = ["रविवार", "सोमवार", "मंगळवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
const MR_MONTHS = [
  "जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून",
  "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर",
];

function longDay(value: string | Date) {
  const d = typeof value === "string" ? new Date(value) : value;
  return `${MR_WEEKDAYS[d.getDay()]}, ${mrNum(String(d.getDate()).padStart(2, "0"))}, ${MR_MONTHS[d.getMonth()]}, ${mrNum(d.getFullYear())}`;
}

function officialTime(value: string | Date) {
  const d = typeof value === "string" ? new Date(value) : value;
  const h = d.getHours();
  const period = h < 12 ? "सकाळी" : h < 16 ? "दुपारी" : h < 19 ? "सायं" : "रात्री";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${period} ${mrNum(String(h12).padStart(2, "0"))}.${mrNum(String(d.getMinutes()).padStart(2, "0"))} वा.`;
}

function monthLabel(fromKey: string, toKey: string) {
  const f = new Date(fromKey);
  const t = new Date(toKey);
  if (f.getMonth() === t.getMonth() && f.getFullYear() === t.getFullYear()) {
    return `माहे ${MR_MONTHS[f.getMonth()]}, ${mrNum(f.getFullYear())}`;
  }
  return `माहे ${MR_MONTHS[f.getMonth()]} ते ${MR_MONTHS[t.getMonth()]}, ${mrNum(t.getFullYear())}`;
}

export default function MeetingSheet() {
  const searchParams = useSearchParams();
  const qFrom = searchParams.get("from");
  const qTo = searchParams.get("to");
  const [m, setM] = useState<{districts: any[], departments: any[]}>({ districts: [], departments: [] });

  const initial = useMemo(() => {
    if (qFrom || qTo) {
      const f = qFrom ?? qTo!;
      return { from: f, to: qTo ?? f };
    }
    const start = new Date(REFERENCE_NOW.getFullYear(), REFERENCE_NOW.getMonth(), 1);
    const end = new Date(REFERENCE_NOW.getFullYear(), REFERENCE_NOW.getMonth() + 1, 0);
    return { from: isoDay(start), to: isoDay(end) };
  }, [qFrom, qTo]);

  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [districtId, setDistrictId] = useState("all");
  const [departmentId, setDepartmentId] = useState("all");
  const [status, setStatus] = useState("पुष्टी");
  const [applied, setApplied] = useState({
    from: initial.from,
    to: initial.to,
    districtId: "all",
    departmentId: "all",
    status: "पुष्टी",
  });
  const [preview, setPreview] = useState(true);
  const [allMeetings, setAllMeetings] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      apiClient.get('/meetings', { params: { page: 1, pageSize: 1000, sortBy: "scheduledAt", sortDir: "asc" } }),
      apiClient.get('/masters')
    ]).then(([meetingsRes, mastersRes]) => {
      if (meetingsRes.data.success) {
        setAllMeetings(meetingsRes.data.rows || []);
      }
      if (mastersRes.data.success) {
        setM(mastersRes.data.data || { districts: [], departments: [] });
      }
    }).catch(console.error);
  }, []);

  const rows = useMemo(() => {
    const fromDate = new Date(applied.from);
    fromDate.setHours(0, 0, 0, 0);
    const toDate = new Date(applied.to);
    toDate.setHours(23, 59, 59, 999);

    return allMeetings.filter((mtg) => {
      const t = new Date(mtg.scheduledAt).getTime();
      if (t < fromDate.getTime() || t > toDate.getTime()) return false;
      
      if (applied.districtId !== "all") {
        const selectedDist = m.districts?.find((d: any) => d.id === applied.districtId);
        if (selectedDist && mtg.districtNameMr !== selectedDist.nameMr && mtg.districtNameMr !== selectedDist.nameEn) return false;
      }
      
      if (applied.departmentId !== "all") {
        const selectedDept = m.departments?.find((d: any) => d.id === applied.departmentId);
        if (selectedDept && mtg.departmentNameMr !== selectedDept.nameMr && mtg.departmentNameMr !== selectedDept.nameEn) return false;
      }

      if (applied.status !== "all" && mtg.status !== applied.status) return false;
      return true;
    }).sort((a, b) => a.scheduledAt < b.scheduledAt ? -1 : 1);
  }, [allMeetings, applied, m]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof rows>();
    rows.forEach((r) => {
      const key = r.scheduledAt.slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), r]);
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [rows]);

  const periodLabel =
    applied.from === applied.to ? fmtDate(applied.from) : `${fmtDate(applied.from)} ते ${fmtDate(applied.to)}`;

  return (
    <>
      <PageHeader
        title="बैठक पत्रक"
        subtitle="माननीय मंत्री महोदयांचे प्रस्तावित बैठक वेळापत्रक"
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "बैठक पत्रक" }]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1" onClick={() => setPreview(true)}>
              <FileText className="size-3.5" /> पत्रक दृश्य
            </Button>
            <Button variant="outline" size="sm" className="gap-1" onClick={() => window.print()}>
              <Printer className="size-3.5" /> प्रिंट
            </Button>
            <Button
              size="sm"
              className="gap-1"
              onClick={() => {
                const csv = toCsv(rows as unknown as Record<string, unknown>[], [
                  { key: "scheduledAt", label: "दिनांक व वेळ" },
                  { key: "reference", label: "संदर्भ क्रमांक" },
                  { key: "title", label: "बैठकीचा विषय" },
                  { key: "venue", label: "स्थळ" },
                  { key: "chairNameMr", label: "अध्यक्ष" },
                  { key: "departmentNameMr", label: "विभाग" },
                  { key: "districtNameMr", label: "जिल्हा" },
                  { key: "status", label: "स्थिती" },
                ]);
                downloadCsv(`meeting-sheet-${applied.from}_${applied.to}.csv`, csv);
              }}
            >
              <Download className="size-3.5" /> पत्रक निर्यात
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 p-4 sm:p-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3 print:hidden">
          <SectionCard title="फिल्टर">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <div className="space-y-1.5">
                <Label className="text-xs">पासून दिनांक</Label>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">पर्यंत दिनांक</Label>
                <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">जिल्हा</Label>
                <Select value={districtId} onValueChange={setDistrictId}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">सर्व जिल्हे</SelectItem>
                    {m.districts.map((d) => (
                      <SelectItem key={d.id} value={d.id}><span data-no-translate>{d.nameMr}</span></SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">विभाग</Label>
                <Select value={departmentId} onValueChange={setDepartmentId}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">सर्व विभाग</SelectItem>
                    {m.departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}><span data-no-translate>{d.nameMr}</span></SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">स्थिती</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">सर्व स्थिती</SelectItem>
                    {MEETING_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}><span data-no-translate>{s}</span></SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                className="text-xs"
                onClick={() => {
                  const s = isoDay(new Date(REFERENCE_NOW.getFullYear(), REFERENCE_NOW.getMonth(), 1));
                  const e = isoDay(new Date(REFERENCE_NOW.getFullYear(), REFERENCE_NOW.getMonth() + 1, 0));
                  setFrom(s);
                  setTo(e);
                  setApplied({ from: s, to: e, districtId, departmentId, status });
                }}
              >
                चालू महिना
              </Button>
              <Button
                size="sm"
                onClick={() => setApplied({ from, to: to < from ? from : to, districtId, departmentId, status })}
              >
                फिल्टर लागू करा
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="gap-1"
                onClick={() => {
                  setFrom(initial.from);
                  setTo(initial.to);
                  setDistrictId("all");
                  setDepartmentId("all");
                  setStatus("पुष्टी");
                  setApplied({ from: initial.from, to: initial.to, districtId: "all", departmentId: "all", status: "पुष्टी" });
                }}
              >
                <RotateCcw className="size-3.5" /> रीसेट करा
              </Button>
            </div>
          </SectionCard>

          <SectionCard title="बैठक वेळापत्रक" description={`${periodLabel} · एकूण बैठका: ${fmtNum(rows.length)}`}>
            {rows.length === 0 ? (
              <EmptyState title="बैठका नाहीत" description="या कालावधीत कोणतीही बैठक आढळली नाही." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border text-left text-[11px] text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">दिनांक</th>
                      <th className="py-2 pr-3 font-medium">वेळ</th>
                      <th className="py-2 pr-3 font-medium">बैठकीचा विषय</th>
                      <th className="py-2 pr-3 font-medium">स्थळ</th>
                      <th className="py-2 pr-3 font-medium">अध्यक्ष</th>
                      <th className="py-2 pr-3 font-medium">विभाग</th>
                      <th className="py-2 pr-3 font-medium">जिल्हा</th>
                      <th className="py-2 font-medium">स्थिती</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const end = new Date(new Date(r.scheduledAt).getTime() + (r.durationMin || 60) * 60000).toISOString();
                      return (
                        <tr key={r.id} className="border-b border-border/60 last:border-0">
                          <td className="py-2 pr-3 whitespace-nowrap">{fmtDate(r.scheduledAt)}</td>
                          <td className="py-2 pr-3 tabular-nums whitespace-nowrap">
                            {fmtTime(r.scheduledAt)} - {fmtTime(end)}
                          </td>
                          <td className="py-2 pr-3">{r.title}</td>
                          <td className="py-2 pr-3">{r.venue}</td>
                          <td className="py-2 pr-3">{r.chairNameMr}</td>
                          <td className="py-2 pr-3">{r.departmentNameMr}</td>
                          <td className="py-2 pr-3">{r.districtNameMr}</td>
                          <td className="py-2"><StatusBadge status={r.status} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-[11px] text-muted-foreground">(वेळापत्रकात बदल होऊ शकतो)</p>
          </SectionCard>
        </div>

        {preview && (
          <SectionCard
            className="min-w-0"
            title="पत्रक पूर्वावलोकन"
            actions={
              <Button
                variant="ghost"
                size="icon"
                className="size-7 print:hidden"
                onClick={() => setPreview(false)}
                aria-label="बंद करा"
              >
                <X className="size-4" />
              </Button>
            }
          >
            <div id="meeting-sheet" className="rounded-lg border border-border bg-card p-5 leading-relaxed">
              <div className="text-center">
                <h2 className="text-[13px] font-bold">मा.ना.श्री. जयकुमार गोरे,</h2>
                <p className="text-[11px]">मंत्री, ग्रामविकास व पंचायत राज, महाराष्ट्र राज्य</p>
                <p className="text-[11px]">तथा पालकमंत्री सोलापूर जिल्हा, महोदय यांच्या पुढील प्रस्तावित बैठका.</p>
                <p className="mt-2 text-[12px] font-semibold">{monthLabel(applied.from, applied.to)}</p>
              </div>
              <table className="mt-4 w-full border-collapse text-[11px]">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="w-12 border border-border px-2 py-1.5 text-center font-semibold">अ.क्र</th>
                    <th className="border border-border px-2 py-1.5 text-left font-semibold">विषय</th>
                    <th className="w-28 border border-border px-2 py-1.5 text-left font-semibold">संपर्क</th>
                    <th className="w-20 border border-border px-2 py-1.5 text-left font-semibold">शेरा</th>
                  </tr>
                </thead>
                <tbody>
                  {grouped.length === 0 && (
                    <tr>
                      <td colSpan={4} className="border border-border px-2 py-6 text-center text-muted-foreground">
                        बैठका नाहीत
                      </td>
                    </tr>
                  )}
                  {grouped.map(([day, dayRows]) => (
                    <Fragment key={day}>
                      <tr>
                        <td colSpan={4} className="border border-border bg-muted/60 px-2 py-1.5 font-semibold">
                          {longDay(day)}
                        </td>
                      </tr>
                      {dayRows.map((r, i) => (
                        <tr key={r.id} className="align-top">
                          <td className="border border-border px-2 py-1.5 text-center">{mrNum(i + 1)}</td>
                          <td className="border border-border px-2 py-1.5">
                            <span className="block font-semibold">{r.title}</span>
                            <span className="block">वेळ :- {officialTime(r.scheduledAt)}</span>
                            <span className="block">
                              स्थळ :- {r.venue}
                              {r.districtNameMr ? `, ${r.districtNameMr}` : ""}
                            </span>
                            <span className="block">संदर्भ :- {r.departmentNameMr}, {r.reference}</span>
                          </td>
                          <td className="border border-border px-2 py-1.5">{r.chairNameMr}</td>
                          <td className="border border-border px-2 py-1.5">{r.status}</td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
              <p className="mt-4 text-center text-[11px]">---***-***--</p>
              <p className="mt-2 text-center text-[10px] text-muted-foreground">
                निर्मिती दिनांक: {fmtDate(new Date())} · एकूण बैठका: {fmtNum(rows.length)}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap justify-between gap-2 print:hidden">
              <Button variant="outline" size="sm" className="gap-1" onClick={() => window.print()}>
                <Printer className="size-3.5" /> प्रिंट करा
              </Button>
              <Button
                size="sm"
                className="gap-1"
                onClick={() => {
                  logExport(auditCtx(), "meetings", "बैठक पत्रक PDF", rows.length);
                  window.print();
                }}
              >
                <Download className="size-3.5" /> PDF डाउनलोड करा
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setPreview(false)}>बंद करा</Button>
            </div>
          </SectionCard>
        )}
      </div>
    </>
  );
}
