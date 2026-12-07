"use client";
import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, List } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState, KpiCard, PageHeader, SectionCard, StatusBadge } from "@/components/en/primitives";
import { fmtDateTime, fmtTime } from "@/lib/en/format";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";
import { type EventRow } from "../page";

const WEEKDAYS = ["सोम", "मंगळ", "बुध", "गुरु", "शुक्र", "शनि", "रवि"];
const MONTHS_MR = ["जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून", "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"];

export default function EventCalendar() {
  const { language } = useTranslation();
  
  const REFERENCE_NOW = new Date();
  const [cursor, setCursor] = useState(() => new Date(REFERENCE_NOW.getFullYear(), REFERENCE_NOW.getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(null);

  const [events, setEvents] = useState<EventRow[]>([]);
  const [kpi, setKpi] = useState({ total: 0, invitations: 0, approved: 0, rejected: 0 });

  useEffect(() => {
    apiClient.get('/events/kpis').then((res) => {
      if (res.data?.success) setKpi(res.data.data);
    }).catch(console.error);
    
    apiClient.get('/events', { params: { pageSize: 500 } }).then((res) => {
      if (res.data?.success) setEvents(res.data.rows || []);
    }).catch(console.error);
  }, []);

  const byDay = useMemo(() => {
    const map = new Map<string, typeof events>();
    events.forEach((e) => {
      const key = new Date(e.scheduledAt).toDateString();
      map.set(key, [...(map.get(key) ?? []), e]);
    });
    return map;
  }, [events]);

  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(cursor.getFullYear(), cursor.getMonth(), i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedEvents = selected ? (byDay.get(selected) ?? []) : [];
  const monthEvents = events
    .filter((e) => {
      const d = new Date(e.scheduledAt);
      return d.getFullYear() === cursor.getFullYear() && d.getMonth() === cursor.getMonth();
    })
    .sort((a, b) => (new Date(a.scheduledAt) < new Date(b.scheduledAt) ? -1 : 1));

  return (
    <>
      <PageHeader
        title="कार्यक्रम दिनदर्शिका"
        subtitle={`${MONTHS_MR[cursor.getMonth()]} ${cursor.getFullYear()} · ${monthEvents.length} कार्यक्रम`}
        breadcrumbs={[
          { label: "मुख्यपृष्ठ", href: "/dashboard" },
          { label: "शासकीय कार्यक्रम", href: "/events" },
          { label: "दिनदर्शिका" },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1" asChild>
              <Link href="/events">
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
          <KpiCard label="या महिन्यातील कार्यक्रम" value={monthEvents.length} tone="primary" />
          <KpiCard label="एकूण आमंत्रणे" value={kpi.total} />
          <KpiCard label="मंजूर व नियोजित" value={kpi.approved} tone="success" />
          <KpiCard label="नवीन / छाननीत" value={kpi.invitations} hint="आगामी कालावधीत" />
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
                const dayEvents = byDay.get(key) ?? [];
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
                      {dayEvents.slice(0, 2).map((e) => (
                        <span key={e.id} className="block truncate rounded-sm bg-primary/10 px-1 text-[10px] text-primary">
                          {fmtTime(e.scheduledAt)} {e.title}
                        </span>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="block text-[10px] text-muted-foreground">+{dayEvents.length - 2} अधिक</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard
            title={selected ? "निवडलेल्या दिवसाचे कार्यक्रम" : "या महिन्यातील कार्यक्रम"}
            {...(selected ? { description: selected } : {})}
            {...(selected
              ? {
                  actions: (
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>सर्व</Button>
                    </div>
                  ),
                }
              : {})}
          >
            {(selected ? selectedEvents : monthEvents).length === 0 ? (
              <EmptyState title="कार्यक्रम नाहीत" description="या कालावधीत कोणताही कार्यक्रम नियोजित नाही." />
            ) : (
              <ul className="divide-y divide-border">
                {(selected ? selectedEvents : monthEvents).map((e) => (
                  <li key={e.id} className="py-2.5">
                    <Link href={`/events/${e.id}`} className="block hover:text-primary">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-1 text-sm font-medium">{e.title}</p>
                        <StatusBadge status={e.status} />
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {fmtDateTime(e.scheduledAt)} · {e.districtNameMr} · {e.venue}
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
