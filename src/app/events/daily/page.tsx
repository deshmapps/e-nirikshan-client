"use client";
import { Fragment, useMemo, useState, useEffect, useCallback } from "react";
import { Download, FileText, Printer, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/en/primitives";
import { downloadCsv, fmtDate, fmtNum, fmtTime, toCsv } from "@/lib/en/format";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";
import { type EventRow } from "../page";

const EVENT_STATUSES_MR = ["आमंत्रण प्राप्त", "छाननीत", "मंजूर", "नियोजित", "नाकारलेले", "पूर्ण", "रद्द"];
const EVENT_STATUSES_EN = ["Invitation Received", "Under Review", "Approved", "Scheduled", "Rejected", "Completed", "Cancelled"];

function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const MR_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
function mrNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => MR_DIGITS[Number(d)]!);
}

const MR_WEEKDAYS = ["रविवार", "सोमवार", "मंगळवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
const MR_MONTHS = ["जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून", "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"];
const EN_WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function longDay(value: string | Date, lang: string) {
  const d = typeof value === "string" ? new Date(value) : value;
  if (lang === "en") {
    return `${EN_WEEKDAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")} ${EN_MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
  }
  return `${MR_WEEKDAYS[d.getDay()]}, ${mrNum(String(d.getDate()).padStart(2, "0"))} ${MR_MONTHS[d.getMonth()]}, ${mrNum(d.getFullYear())}`;
}

function officialTime(value: string | Date, lang: string) {
  const d = typeof value === "string" ? new Date(value) : value;
  const h = d.getHours();
  const min = String(d.getMinutes()).padStart(2, "0");
  if (lang === "en") {
    const h12 = h % 12 === 0 ? 12 : h % 12;
    const period = h < 12 ? "AM" : "PM";
    return `${String(h12).padStart(2, "0")}:${min} ${period}`;
  }
  const period = h < 12 ? "सकाळी" : h < 16 ? "दुपारी" : h < 19 ? "सायं" : "रात्री";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${period} ${mrNum(String(h12).padStart(2, "0"))}.${mrNum(min)} वा.`;
}

export default function ProgrammeSheet() {
  const { language } = useTranslation();
  const en = language === "en";
  const REFERENCE_NOW = new Date();

  const [allEvents, setAllEvents] = useState<EventRow[]>([]);
  const [districts, setDistricts] = useState<{ id: string; nameMr: string; nameEn?: string }[]>([]);

  const initialFrom = isoDay(REFERENCE_NOW);
  const initialTo = isoDay(new Date(REFERENCE_NOW.getTime() + 6 * 86400000));

  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [districtId, setDistrictId] = useState("all");
  const [status, setStatus] = useState("all");
  const [applied, setApplied] = useState({ from: initialFrom, to: initialTo, districtId: "all", status: "all" });
  const [preview, setPreview] = useState(true);

  useEffect(() => {
    apiClient.get('/events', { params: { pageSize: 500 } }).then((res) => {
      if (res.data?.success) setAllEvents(res.data.rows || []);
    }).catch(console.error);

    apiClient.get('/masters').then((res) => {
      if (res.data?.success) setDistricts(res.data.data?.districts || []);
    }).catch(console.error);
  }, []);

  const rows = useMemo(() => {
    return allEvents
      .filter((e) => {
        const day = e.scheduledAt?.slice(0, 10);
        if (!day) return false;
        if (day < applied.from || day > applied.to) return false;
        if (applied.districtId !== "all" && e.districtId !== applied.districtId) return false;
        if (applied.status !== "all" && e.status !== applied.status) return false;
        return true;
      })
      .sort((a, b) => (a.scheduledAt < b.scheduledAt ? -1 : 1));
  }, [allEvents, applied]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof rows>();
    rows.forEach((r) => {
      const key = r.scheduledAt?.slice(0, 10);
      if (key) map.set(key, [...(map.get(key) ?? []), r]);
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [rows]);

  const singleDay = applied.from === applied.to;
  const periodLabel = singleDay
    ? fmtDate(applied.from)
    : `${fmtDate(applied.from)} ${en ? "to" : "ते"} ${fmtDate(applied.to)}`;

  const EVENT_STATUSES = en ? EVENT_STATUSES_EN : EVENT_STATUSES_MR;

  const applyToday = useCallback(() => {
    const d = isoDay(REFERENCE_NOW);
    setFrom(d); setTo(d);
    setApplied({ from: d, to: d, districtId, status });
  }, [districtId, status]);

  const applyReset = useCallback(() => {
    setFrom(initialFrom); setTo(initialTo);
    setDistrictId("all"); setStatus("all");
    setApplied({ from: initialFrom, to: initialTo, districtId: "all", status: "all" });
  }, [initialFrom, initialTo]);

  return (
    <>
      <PageHeader
        title={en ? "Programme Sheet" : "कार्यक्रम पत्रक"}
        subtitle={en ? "Hon. Minister's Official Schedule" : "माननीय मंत्री महोदयांचे वेळापत्रक"}
        breadcrumbs={[
          { label: en ? "Home" : "मुख्यपृष्ठ", href: "/dashboard" },
          { label: en ? "Events" : "कार्यक्रम व्यवस्थापन", href: "/events" },
          { label: en ? "Programme Sheet" : "कार्यक्रम पत्रक" },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1" onClick={() => setPreview(true)}>
              <FileText className="size-3.5" /> {en ? "Sheet View" : "पत्रक दृश्य"}
            </Button>
            <Button variant="outline" size="sm" className="gap-1" onClick={() => window.print()}>
              <Printer className="size-3.5" /> {en ? "Print" : "प्रिंट"}
            </Button>
            <Button
              size="sm"
              className="gap-1"
              onClick={() => {
                const csv = toCsv(rows as unknown as Record<string, unknown>[], [
                  { key: "scheduledAt", label: en ? "Date & Time" : "दिनांक व वेळ" },
                  { key: "title", label: en ? "Programme Name" : "कार्यक्रमाचे नाव" },
                  { key: "venue", label: en ? "Venue" : "स्थळ" },
                  { key: "districtNameMr", label: en ? "District" : "जिल्हा" },
                  { key: "organiser", label: en ? "Organiser" : "आयोजक विभाग" },
                  { key: "majorPresence", label: en ? "Chief Guest" : "प्रमुख उपस्थिती" },
                  { key: "status", label: en ? "Status" : "स्थिती" },
                ]);
                downloadCsv(`programme-sheet-${applied.from}_${applied.to}.csv`, csv);
              }}
            >
              <Download className="size-3.5" /> {en ? "Export Sheet" : "पत्रक निर्यात"}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 p-4 sm:p-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3 print:hidden">
          <SectionCard title={en ? "Filters" : "फिल्टर"}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label className="text-xs">{en ? "From Date" : "पासून दिनांक"}</Label>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{en ? "To Date" : "पर्यंत दिनांक"}</Label>
                <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{en ? "District" : "जिल्हा"}</Label>
                <Select value={districtId} onValueChange={setDistrictId}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{en ? "All Districts" : "सर्व जिल्हे"}</SelectItem>
                    {districts.map((d) => (
                      <SelectItem key={d.id} value={d.id}>{en ? (d.nameEn || d.nameMr) : d.nameMr}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{en ? "Status" : "स्थिती"}</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{en ? "All Statuses" : "सर्व स्थिती"}</SelectItem>
                    {EVENT_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="outline" className="text-xs" onClick={applyToday}>
                {en ? "Today" : "आजचा दिवस"}
              </Button>
              <Button size="sm" onClick={() => setApplied({ from, to: to < from ? from : to, districtId, status })}>
                {en ? "Apply Filters" : "फिल्टर लागू करा"}
              </Button>
              <Button size="sm" variant="outline" className="gap-1" onClick={applyReset}>
                <RotateCcw className="size-3.5" /> {en ? "Reset" : "रीसेट करा"}
              </Button>
            </div>
          </SectionCard>

          <SectionCard
            title={en ? "Programme Schedule" : "कार्यक्रम वेळापत्रक"}
            description={`${periodLabel} · ${en ? "Total" : "एकूण कार्यक्रम:"} ${fmtNum(rows.length)}${en ? " events" : ""}`}
          >
            {rows.length === 0 ? (
              <EmptyState
                title={en ? "No Programmes" : "कार्यक्रम नाहीत"}
                description={en ? "No programmes scheduled for this period." : "या कालावधीत कोणताही कार्यक्रम नियोजित नाही."}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border text-left text-[11px] text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">{en ? "Date" : "दिनांक"}</th>
                      <th className="py-2 pr-3 font-medium">{en ? "Time" : "वेळ"}</th>
                      <th className="py-2 pr-3 font-medium">{en ? "Programme Name" : "कार्यक्रमाचे नाव"}</th>
                      <th className="py-2 pr-3 font-medium">{en ? "Venue" : "स्थळ"}</th>
                      <th className="py-2 pr-3 font-medium">{en ? "District" : "जिल्हा"}</th>
                      <th className="py-2 pr-3 font-medium">{en ? "Organiser" : "आयोजक विभाग"}</th>
                      <th className="py-2 pr-3 font-medium">{en ? "Chief Guest" : "प्रमुख उपस्थिती"}</th>
                      <th className="py-2 font-medium">{en ? "Status" : "स्थिती"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="border-b border-border/60 last:border-0">
                        <td className="py-2 pr-3 whitespace-nowrap">{fmtDate(r.scheduledAt)}</td>
                        <td className="py-2 pr-3 tabular-nums whitespace-nowrap">{fmtTime(r.scheduledAt)}</td>
                        <td className="py-2 pr-3">{r.title}</td>
                        <td className="py-2 pr-3">{r.venue}</td>
                        <td className="py-2 pr-3">{r.districtNameMr}</td>
                        <td className="py-2 pr-3">{r.organiser}</td>
                        <td className="py-2 pr-3">{r.majorPresence}</td>
                        <td className="py-2"><StatusBadge status={r.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-[11px] text-muted-foreground">
              {en ? "(Schedule may be subject to change)" : "(वेळापत्रकात बदल होऊ शकतो)"}
            </p>
          </SectionCard>
        </div>

        {preview && (
          <SectionCard
            className="min-w-0"
            title={en ? "Sheet Preview" : "पत्रक पूर्वावलोकन"}
            actions={
              <Button variant="ghost" size="icon" className="size-7 print:hidden" onClick={() => setPreview(false)} aria-label={en ? "Close" : "बंद करा"}>
                <X className="size-4" />
              </Button>
            }
          >
            <div id="daily-sheet" className="rounded-lg border border-border bg-card p-5 leading-relaxed">
              {singleDay ? (
                <>
                  <h2 className="text-center text-[13px] font-bold">
                    {en
                      ? `Daily Programme of Hon. Shri. Jaykumar Gore, Minister (Rural Development & Panchayat Raj) and Guardian Minister Solapur, Maharashtra, on ${longDay(applied.from, language)}`
                      : `मा.ना.श्री. जयकुमार गोरे, मंत्री (ग्रामविकास व पंचायत राज) तथा पालकमंत्री सोलापूर, महाराष्ट्र राज्य, मंत्रालय, मुंबई यांचा ${longDay(applied.from, language)} रोजीचा दैनंदिन कार्यक्रम`}
                  </h2>
                  <table className="mt-4 w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-muted/50">
                        <th className="w-12 border border-border px-2 py-1.5 text-center font-semibold">{en ? "Sr." : "अ. क्र"}</th>
                        <th className="w-36 border border-border px-2 py-1.5 text-left font-semibold">{en ? "Time" : "वेळ"}</th>
                        <th className="border border-border px-2 py-1.5 text-left font-semibold">{en ? "Subject" : "विषय"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.length === 0 && (
                        <tr>
                          <td colSpan={3} className="border border-border px-2 py-6 text-center text-muted-foreground">
                            {en ? "No programmes" : "कार्यक्रम नाहीत"}
                          </td>
                        </tr>
                      )}
                      {rows.map((r, i) => (
                        <tr key={r.id} className="align-top">
                          <td className="border border-border px-2 py-1.5 text-center">{en ? i + 1 : mrNum(i + 1)}</td>
                          <td className="border border-border px-2 py-1.5">{officialTime(r.scheduledAt, language)}</td>
                          <td className="border border-border px-2 py-1.5">
                            <span className="block font-semibold">{r.title}</span>
                            <span className="block">{en ? "Venue" : "स्थळ"} :- {r.venue}, {r.districtNameMr}</span>
                            <span className="block">{en ? "Reference" : "संदर्भ"} :- {r.organiser}{r.majorPresence ? `, ${r.majorPresence}` : ""}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-4 text-center text-[11px]">---***-***--</p>
                </>
              ) : (
                <>
                  <div className="text-center">
                    <h2 className="text-[13px] font-bold">
                      {en ? "Hon. Shri. Jaykumar Gore," : "मा.ना.श्री. जयकुमार गोरे,"}
                    </h2>
                    <p className="text-[11px]">
                      {en ? "Minister, Rural Development & Panchayat Raj, Maharashtra" : "मंत्री, ग्रामविकास व पंचायत राज, महाराष्ट्र राज्य"}
                    </p>
                    <p className="text-[11px]">
                      {en ? "and Guardian Minister, Solapur District — Proposed Programme." : "तथा पालकमंत्री सोलापूर जिल्हा, महोदय यांचा पुढील प्रस्तावित कार्यक्रम."}
                    </p>
                    <p className="mt-2 text-[12px] font-semibold">{en ? "Period" : "कालावधी"} : {periodLabel}</p>
                  </div>
                  <table className="mt-4 w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-muted/50">
                        <th className="w-12 border border-border px-2 py-1.5 text-center font-semibold">{en ? "Sr." : "अ.क्र"}</th>
                        <th className="border border-border px-2 py-1.5 text-left font-semibold">{en ? "Subject" : "विषय"}</th>
                        <th className="w-28 border border-border px-2 py-1.5 text-left font-semibold">{en ? "Chief Guest" : "संपर्क"}</th>
                        <th className="w-20 border border-border px-2 py-1.5 text-left font-semibold">{en ? "Status" : "शेरा"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grouped.length === 0 && (
                        <tr>
                          <td colSpan={4} className="border border-border px-2 py-6 text-center text-muted-foreground">
                            {en ? "No programmes" : "कार्यक्रम नाहीत"}
                          </td>
                        </tr>
                      )}
                      {grouped.map(([day, dayRows]) => (
                        <Fragment key={day}>
                          <tr>
                            <td colSpan={4} className="border border-border bg-muted/60 px-2 py-1.5 font-semibold">
                              {longDay(day, language)}
                            </td>
                          </tr>
                          {dayRows.map((r, i) => (
                            <tr key={r.id} className="align-top">
                              <td className="border border-border px-2 py-1.5 text-center">{en ? i + 1 : mrNum(i + 1)}</td>
                              <td className="border border-border px-2 py-1.5">
                                <span className="block font-semibold">{r.title}</span>
                                <span className="block">{en ? "Time" : "वेळ"} :- {officialTime(r.scheduledAt, language)}</span>
                                <span className="block">{en ? "Venue" : "स्थळ"} :- {r.venue}, {r.districtNameMr}</span>
                                <span className="block">{en ? "Reference" : "संदर्भ"} :- {r.organiser}</span>
                              </td>
                              <td className="border border-border px-2 py-1.5">{r.majorPresence}</td>
                              <td className="border border-border px-2 py-1.5">{r.status}</td>
                            </tr>
                          ))}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
              <p className="mt-4 text-center text-[10px] text-muted-foreground">
                {en ? "Generated on:" : "निर्मिती दिनांक:"} {fmtDate(new Date())} · {en ? "Total events:" : "एकूण कार्यक्रम:"} {fmtNum(rows.length)}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap justify-between gap-2 print:hidden">
              <Button variant="outline" size="sm" className="gap-1" onClick={() => window.print()}>
                <Printer className="size-3.5" /> {en ? "Print" : "प्रिंट करा"}
              </Button>
              <Button size="sm" className="gap-1" onClick={() => window.print()}>
                <Download className="size-3.5" /> {en ? "Download PDF" : "PDF डाउनलोड करा"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setPreview(false)}>{en ? "Close" : "बंद करा"}</Button>
            </div>
          </SectionCard>
        )}
      </div>
    </>
  );
}
