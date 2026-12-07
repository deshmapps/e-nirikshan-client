"use client";
import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, List } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState, KpiCard, PageHeader, SectionCard, StatusBadge } from "@/components/en/primitives";
import { fmtDateTime, fmtTime } from "@/lib/en/format";
import { apiClient } from "@/lib/axios";

const WEEKDAYS = ["सोम", "मंगळ", "बुध", "गुरु", "शुक्र", "शनि", "रवि"];
const MONTHS_MR = ["जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून", "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"];
const REFERENCE_NOW = new Date();


const STATUS_TABS: { key: string; label: string }[] = [
  { key: "all", label: "सर्व" },
  { key: "नियोजित", label: "नियोजित" },
  { key: "पुष्टी", label: "मंजूर / पुष्टी" },
  { key: "पूर्ण", label: "पूर्ण" },
  { key: "स्थगित", label: "स्थगित" },
  { key: "रद्द", label: "रद्द" },
];

export default function MeetingsCalendar() {

  const [kpi, setKpi] = useState({ total: 0, scheduled: 0, completed: 0, postponed: 0, cancelled: 0, pendingRequests: 0, agendaReady: 0, momCompliance: 0 });
  const [cursor, setCursor] = useState(() => new Date(REFERENCE_NOW.getFullYear(), REFERENCE_NOW.getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState("all");
  const [allMeetings, setAllMeetings] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiClient.get('/meetings/kpis'),
      apiClient.get('/meetings', { params: { page: 1, pageSize: 500, sortBy: "scheduledAt", sortDir: "desc" } })
    ]).then(([kpiRes, meetingsRes]) => {
      if (kpiRes.data.success) {
        setKpi({ ...kpiRes.data.data, agendaReady: 0, momCompliance: 0 });
      }
      if (meetingsRes.data.success) {
        setAllMeetings(meetingsRes.data.rows || []);
      }
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const meetings = useMemo(
    () => allMeetings.filter((m: any) => (status === "all" ? true : m.status === status)),
    [allMeetings, status],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, typeof meetings>();
    meetings.forEach((m) => {
      const key = new Date(m.scheduledAt).toDateString();
      map.set(key, [...(map.get(key) ?? []), m]);
    });
    return map;
  }, [meetings]);

  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(cursor.getFullYear(), cursor.getMonth(), i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedMeetings = selected ? (byDay.get(selected) ?? []) : [];
  const monthMeetings = meetings
    .filter((m) => {
      const d = new Date(m.scheduledAt);
      return d.getFullYear() === cursor.getFullYear() && d.getMonth() === cursor.getMonth();
    })
    .sort((a, b) => (a.scheduledAt < b.scheduledAt ? -1 : 1));

  return (
    <>
      <PageHeader
        title="बैठक दिनदर्शिका"
        subtitle={`${MONTHS_MR[cursor.getMonth()]} ${cursor.getFullYear()} · ${monthMeetings.length} बैठका`}
        breadcrumbs={[
          { label: "मुख्यपृष्ठ", href: "/dashboard" },
          { label: "बैठक नोंदवही", href: "/meetings" },
          { label: "दिनदर्शिका" },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1" asChild>
              <Link href="/meetings">
                <List className="size-3.5" /> यादी दृश्य
              </Link>
            </Button>
            <Button variant="outline" size="icon" className="size-8" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCursor(new Date(REFERENCE_NOW.getFullYear(), REFERENCE_NOW.getMonth(), 1))}>
              चालू महिना
            </Button>
            <Button variant="outline" size="icon" className="size-8" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
              <ChevronRight className="size-4" />
            </Button>
          </>
        }
      />
      <div className="space-y-3 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="या महिन्यातील बैठका" value={monthMeetings.length} tone="primary" />
          <KpiCard label="नियोजित व पुष्टी" value={kpi.scheduled} />
          <KpiCard label="पूर्ण झालेल्या" value={kpi.completed} tone="success" />
          <KpiCard label="स्थगित / रद्द" value={kpi.postponed + kpi.cancelled} tone="warning" />
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-lg border border-border bg-card p-2">
          {STATUS_TABS.map((t) => (
            <Button
              key={t.key}
              size="sm"
              variant={status === t.key ? "default" : "ghost"}
              className="h-8 text-xs"
              onClick={() => setStatus(t.key)}
            >
              {t.label}
            </Button>
          ))}
        </div>

        <div className="grid gap-3 lg:grid-cols-3">
          <SectionCard title="मासिक दृश्य" className="lg:col-span-2" contentClassName="p-2">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((d, i) => {
                if (!d) return <div key={`empty-${i}`} className="min-h-20 rounded-md bg-muted/20" />;
                const key = d.toDateString();
                const dayMeetings = byDay.get(key) ?? [];
                const isToday = key === REFERENCE_NOW.toDateString();
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelected(key)}
                    className={cn(
                      "min-h-20 rounded-md border border-border p-1 text-left transition-colors hover:border-primary/50 hover:bg-primary/[0.04]",
                      isToday && "border-primary bg-primary/[0.06]",
                      selected === key && "ring-2 ring-primary/40",
                    )}
                  >
                    <span className={cn("text-[11px] font-medium tabular-nums", isToday && "text-primary")}>
                      {d.getDate()}
                    </span>
                    <div className="mt-0.5 space-y-0.5">
                      {dayMeetings.slice(0, 2).map((m) => (
                        <span key={m.id} className="block truncate rounded-sm bg-primary/10 px-1 text-[10px] text-primary">
                          {fmtTime(m.scheduledAt)} {m.title}
                        </span>
                      ))}
                      {dayMeetings.length > 2 && (
                        <span className="block text-[10px] text-muted-foreground">+{dayMeetings.length - 2} अधिक</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard
            title={selected ? "निवडलेल्या दिवसाच्या बैठका" : "या महिन्यातील बैठका"}
            {...(selected ? { description: selected } : {})}
            {...(selected
              ? {
                actions: (
                  <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>सर्व</Button>
                ),
              }
              : {})}
          >
            {(selected ? selectedMeetings : monthMeetings).length === 0 ? (
              <EmptyState title="बैठका नाहीत" description="या कालावधीत कोणतीही बैठक नियोजित नाही." />
            ) : (
              <ul className="divide-y divide-border">
                {(selected ? selectedMeetings : monthMeetings).map((m) => (
                  <li key={m.id} className="py-2.5">
                    <Link href={`/meetings/${m.id}`} className="block hover:text-primary">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-1 text-sm font-medium">{m.title}</p>
                        <StatusBadge status={m.status} />
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {fmtDateTime(m.scheduledAt)} · {m.departmentNameMr} · {m.venue}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>
    </>
  );
}
