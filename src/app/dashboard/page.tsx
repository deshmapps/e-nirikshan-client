"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  ClipboardList,
  FileText,
  Gavel,
  Megaphone,
  MessageSquareWarning,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { KpiCard, PageHeader, SectionCard, StatusBadge, AiBanner } from "@/components/en/primitives";
import { fmtDate, fmtNum, relTime, slaState } from "@/lib/en/format";
export type LetterRow = any;
export type MeetingRow = any;
import { useTranslation } from "@/i18n/i18n";
import { apiClient } from "@/lib/axios";
import { useAppSelector } from "@/lib/hooks";

const PIE_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-info)",
  "var(--color-warning)",
  "var(--color-success)",
];

const AGEING_COLORS: Record<string, string> = {
  '0-3': '#10b981',  // emerald
  '4-7': '#0284c7',  // sky
  '8-15': '#f59e0b', // amber
  '15+': '#ef4444'   // rose
};

export default function DashboardHome() {
  const router = useRouter();
  const { user } = useAppSelector((state: any) => state.auth);
  const { language } = useTranslation();
  const [data, setData] = useState<{
    kpi: any;
    trend: any;
    ageing: any;
    byCategory: any;
    byDept: any;
    activity: any;
    insights: any;
  } | null>(null);
  const [urgent, setUrgent] = useState<LetterRow[]>([]);
  const [meetings, setMeetings] = useState<MeetingRow[]>([]);

  useEffect(() => {
    apiClient.get('/dashboard').then(res => {
      if (res.data?.success) {
        setData(res.data.data);
      }
    }).catch(err => console.error("Failed to fetch dashboard data:", err));

    apiClient.get('/correspondence/letters', { params: { page: 1, pageSize: 6, scope: "pending", sortBy: "dueAt", sortDir: "asc" } }).then((res) => {
      const data = res.data?.data;
      const rows = Array.isArray(data) ? data : (data?.rows || []);
      setUrgent(Array.isArray(rows) ? rows : []);
    }).catch(err => console.error("Failed to fetch letters:", err));

    apiClient.get('/meetings', { params: { page: 1, pageSize: 5, sortBy: "scheduledAt", sortDir: "asc" } }).then((res) => {
      const data = res.data?.data;
      const rows = Array.isArray(data) ? data : (data?.rows || []);
      if (Array.isArray(rows)) {
        setMeetings(rows.filter((m: any) => m.status !== "पूर्ण").slice(0, 5));
      }
    }).catch(err => console.error("Failed to fetch meetings:", err));
  }, []);

  if (!data) return <div className="p-6 text-sm text-muted-foreground">आढावा तयार होत आहे…</div>;
  const kpi = {
    letters: data.kpi?.letters || {},
    atr: data.kpi?.atr || {},
    complaints: data.kpi?.complaints || {},
    meetings: data.kpi?.meetings || {},
    events: data.kpi?.events || {},
    press: data.kpi?.press || {}
  };

  return (
    <>
      <PageHeader
        title={
          language === "en"
            ? `Hello, ${user?.nameMr ?? ""}`
            : `नमस्कार, ${user?.nameMr ?? ""}`
        }
        subtitle={`आजचा कार्यभार आढावा · ${fmtDate(new Date())}`}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/reports">अहवाल केंद्र</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/letters/new">नवीन पत्र नोंदणी</Link>
            </Button>
          </>
        }
      />

      <div className="space-y-4 p-4 sm:p-6">
        <section className="hero-gradient hero-grid relative overflow-hidden rounded-2xl px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-white">
                {language === "en" ? "Welcome, " : "स्वागतम्, "}
                <span data-no-translate>{user?.nameMr ?? "मान्यवर"}</span>!
              </h2>
              <p className="mt-0.5 text-xs text-white/70">
                आपल्या कामाच्या आणि महत्त्वाच्या बाबी एका नजरेत · {fmtDate(new Date())}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "नवीन पत्र", href: "/letters/new" },
                { label: "नवीन बैठक", href: "/meetings/new" },
                { label: "प्रसिद्धीपत्रक", href: "/press/new" },
                { label: "अहवाल पहा", href: "/reports" },
              ].map((q) => (
                <Link
                  key={q.href}
                  href={q.href}
                  className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-center text-[11px] font-medium text-white backdrop-blur transition-colors hover:bg-white/20"
                >
                  {q.label}
                </Link>
              ))}
            </div>
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="एकूण पत्रे"
            value={kpi.letters.total}
            hint={`${fmtNum(kpi.letters.received)} आवक · ${fmtNum(kpi.letters.outgoing)} जावक`}
            icon={<FileText className="size-4" />}
            href="/letters"
            tone="primary"
          />
          <KpiCard
            label="प्रलंबित पत्रे"
            value={kpi.letters.pending}
            hint={`सरासरी निपटारा ${fmtNum(kpi.letters.avgResolutionDays, 1)} दिवस`}
            icon={<ClipboardList className="size-4" />}
            href="/letters"
            tone="warning"
          />
          <KpiCard
            label="मुदतबाह्य प्रकरणे"
            value={kpi.letters.overdue}
            hint={`${fmtNum(kpi.letters.escalated)} एस्कलेटेड`}
            icon={<AlertTriangle className="size-4" />}
            href="/letters/escalations"
            tone="danger"
          />
          <KpiCard
            label="ATR अनुपालन"
            value={`${fmtNum(kpi.atr.compliance)}%`}
            hint={`${fmtNum(kpi.atr.pending)} कार्यवाही प्रलंबित`}
            icon={<Gavel className="size-4" />}
            href="/atr"
            tone="success"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="मतदारसंघ"
            value={kpi.complaints.total}
            hint={`${fmtNum(kpi.complaints.pending)} प्रलंबित`}
            icon={<MessageSquareWarning className="size-4" />}
            href="/complaints"
          />
          <KpiCard
            label="बैठका"
            value={kpi.meetings.total}
            hint={`${fmtNum(kpi.meetings.scheduled)} नियोजित · ${fmtNum(kpi.meetings.pendingRequests)} विनंत्या`}
            icon={<CalendarDays className="size-4" />}
            href="/meetings"
          />
          <KpiCard
            label="कार्यक्रम"
            value={kpi.events.total}
            hint={`${fmtNum(kpi.events.upcoming)} आगामी`}
            icon={<CalendarDays className="size-4" />}
            href="/events"
          />
          <KpiCard
            label="प्रसिद्धीपत्रके"
            value={kpi.press.total}
            hint={`${fmtNum(kpi.press.pending)} मंजुरीच्या प्रतीक्षेत`}
            icon={<Megaphone className="size-4" />}
            href="/press"
          />
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <SectionCard
            title="पत्र आवक–निपटारा कल"
            description="मागील सहा महिन्यांतील मासिक तुलना"
            className="xl:col-span-2"
          >
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={data.trend || []} margin={{ left: -18, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="gIn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gOut" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-success)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="var(--color-success)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid var(--color-border)",
                    background: "var(--color-card)",
                  }}
                />
                <Area type="monotone" dataKey="प्राप्त" stroke="var(--color-primary)" fill="url(#gIn)" strokeWidth={2} />
                <Area type="monotone" dataKey="निकाली" stroke="var(--color-success)" fill="url(#gOut)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </SectionCard>

          <SectionCard title="वर्गवारीनिहाय विभागणी" description="सर्वाधिक आठ वर्गवाऱ्या">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={data.byCategory || []}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={84}
                  paddingAngle={2}
                >
                  {(data.byCategory || []).map((_: any, i: number) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid var(--color-border)",
                    background: "var(--color-card)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <ul className="mt-2 space-y-1">
              {(data.byCategory || []).slice(0, 5).map((c: any, i: number) => (
                <li key={c.name} className="flex items-center gap-2 text-xs">
                  <span className="size-2 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{c.name}</span>
                  <span className="tabular-nums">{fmtNum(c.value)}</span>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <SectionCard
            title="वयोगटनिहाय प्रलंबितता (Ageing Tracking)"
            description="0-3 दिवस, 4-7 दिवस, 8-15 दिवस व 15+ दिवस प्रलंबितता"
          >
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data.ageing || []} margin={{ left: -20, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="var(--color-muted-foreground)" />
                <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid var(--color-border)",
                    background: "var(--color-card)",
                  }}
                />
                <Bar
                  dataKey="value"
                  radius={[4, 4, 0, 0]}
                  onClick={(entry: any) => {
                    if (entry?.key) router.push(`/letters?ageing=${entry.key}`);
                  }}
                  className="cursor-pointer"
                >
                  {(data.ageing || []).map((entry: any, index: number) => (
                    <Cell
                      key={`age-cell-${index}`}
                      fill={AGEING_COLORS[entry.key] || "var(--color-primary)"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>

            {/* Quick Filter Clickable Pills */}
            <div className="mt-2.5 grid grid-cols-4 gap-1.5 border-t border-border/70 pt-2.5">
              {(data.ageing || []).map((a: any) => (
                <Link
                  key={a.key}
                  href={`/letters?ageing=${a.key}`}
                  className="rounded-lg border border-border/70 bg-card p-2 text-center transition-all hover:border-primary/50 hover:bg-muted/40 hover:shadow-sm"
                  title={`${a.name} पत्रे पहा`}
                >
                  <span className="block text-[10px] text-muted-foreground font-medium truncate">{a.name}</span>
                  <span className="text-base font-bold tabular-nums" style={{ color: AGEING_COLORS[a.key] || 'inherit' }}>
                    {fmtNum(a.value)}
                  </span>
                </Link>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="विभागनिहाय अनुपालन"
            description="निकाली प्रमाण (%)"
            className="xl:col-span-2"
            contentClassName="p-0"
          >
            <ScrollArea className="h-56">
              <table className="w-full text-sm">
                <tbody>
                  {(data.byDept || []).map((d: any) => (
                    <tr key={d.id} className="border-b border-border last:border-0">
                      <td className="max-w-64 truncate px-4 py-2 text-xs">{d.name}</td>
                      <td className="px-2 py-2 text-right text-xs tabular-nums text-muted-foreground">
                        {fmtNum(d.pending)} प्रलंबित
                      </td>
                      <td className="w-40 px-4 py-2">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${d.compliance}%` }}
                            />
                          </div>
                          <span className="w-9 text-right text-xs tabular-nums">{fmtNum(d.compliance)}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>
          </SectionCard>
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <SectionCard
            title="तातडीच्या कार्यवाही"
            description="मुदतीनुसार क्रमवारी"
            actions={
              <Button variant="ghost" size="sm" asChild>
                <Link href="/letters">सर्व पहा</Link>
              </Button>
            }
            contentClassName="p-0"
          >
            <ul className="divide-y divide-border">
              {urgent.map((l) => {
                const sla = slaState(l.dueAt, l.receivedAt);
                return (
                  <li key={l.id}>
                    <Link
                      href={`/letters/${l.id}`}
                      className="block px-4 py-2.5 transition-colors hover:bg-accent"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium">{l.reference}</span>
                        <StatusBadge status={l.priority} />
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{l.subject}</p>
                      <p
                        className={`mt-0.5 text-[11px] ${sla.overdue ? "text-destructive" : "text-muted-foreground"}`}
                      >
                        {sla.label} · {l.ownerNameMr}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </SectionCard>

          <SectionCard
            title="आगामी बैठका"
            actions={
              <Button variant="ghost" size="sm" asChild>
                <Link href="/meetings">सर्व पहा</Link>
              </Button>
            }
            contentClassName="p-0"
          >
            <ul className="divide-y divide-border">
              {meetings.map((m) => (
                <li key={m.id}>
                  <Link
                    href={`/meetings/${m.id}`}
                    className="block px-4 py-2.5 transition-colors hover:bg-accent"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium">{m.title}</span>
                      <StatusBadge status={m.status} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {fmtDate(m.scheduledAt)} · {m.venue}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard title="अलीकडील प्रणाली नोंदी" contentClassName="p-0">
            <ul className="divide-y divide-border">
              {(data.activity || []).map((a: any) => (
                <li key={a.id} className="px-4 py-2.5">
                  <p className="truncate text-xs font-medium">{a.summary}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {a.actorName} · {a.entityRef} · {relTime(a.at)}
                  </p>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>

        <SectionCard
          title="AI विश्लेषण संकेत"
          description="नमुना-आधारित निरीक्षणे — निर्णय अधिकाऱ्यांचाच"
          actions={
            <Badge variant="outline" className="gap-1 text-[10px]">
              <TrendingUp className="size-3" /> सल्लागार
            </Badge>
          }
        >
          <AiBanner />
          <ul className="mt-3 grid gap-2 md:grid-cols-3">
            {(Array.isArray(data.insights) ? data.insights : (data.insights?.insights || [])).map((i: any) => (
              <li key={i.title} className="rounded-md border border-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium">{i.title}</p>
                  <StatusBadge status={i.severity} />
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{i.detail}</p>
                <p className="mt-1.5 text-[10px] text-muted-foreground">
                  विश्वासार्हता {fmtNum(i.confidence * 100)}%
                </p>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </>
  );
}
