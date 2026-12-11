"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Clock, FileCheck2, Inbox, RotateCcw, SlidersHorizontal } from "lucide-react";
import {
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KpiCard, PageHeader, SectionCard } from "@/components/en/primitives";
import { fmtNum } from "@/lib/en/format";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";

const COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-chart-6)",
  "var(--color-info)",
  "var(--color-success)",
];

export default function LettersDashboard() {
  const { language } = useTranslation();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [applied, setApplied] = useState(0);

  const [data, setData] = useState({
    kpi: { total: 0, received: 0, outgoing: 0, active: 0, pending: 0, escalated: 0, closed: 0, drafts: 0, overdue: 0, avgResolutionDays: 0, classified: 0, unclassified: 0 },
    categories: [] as any[],
    subcategories: [] as any[],
    depts: [] as any[],
    ageing: [] as any[]
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params: Record<string, string> = {};
    if (from) params.from = from;
    if (to) params.to = to;
    apiClient.get("/correspondence/dashboard", { params })
      .then(res => {
        if (res.data?.success && res.data?.data) {
          setData(res.data.data);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Failed to fetch dashboard data", err);
        setLoading(false);
      });
  }, [applied]);

  const { kpi, categories, subcategories = [], depts, ageing } = data;
  const catTotal = categories.reduce((s, c) => s + c.value, 0) || 1;
  const ageTotal = ageing.reduce((s, a) => s + a.value, 0) || 1;

  return (
    <>
      <PageHeader
        title="पत्र व्यवहार डॅशबोर्ड"
        subtitle="पत्र ट्रॅकिंग व मॉनिटरिंगचा विश्लेषणात्मक आढावा"
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "पत्र व्यवहार डॅशबोर्ड" }]}
        actions={
          <Button size="sm" asChild>
            <Link href="/letters">पत्र नोंदवही</Link>
          </Button>
        }
      />

      <div className="space-y-4 p-4 sm:p-6">
        <SectionCard title="फिल्टर" description="कालावधी निवडून आकडेवारी पहा">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-40">
              <Label className="mb-1.5 block text-xs text-muted-foreground">पासून</Label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 text-sm" />
            </div>
            <div className="min-w-40">
              <Label className="mb-1.5 block text-xs text-muted-foreground">पर्यंत</Label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 text-sm" />
            </div>
            <Button size="sm" className="h-9 gap-1" onClick={() => setApplied((v) => v + 1)}>
              <SlidersHorizontal className="size-3.5" /> फिल्टर लागू करा
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-9 gap-1"
              onClick={() => {
                setFrom("");
                setTo("");
                setApplied((v) => v + 1);
              }}
            >
              <RotateCcw className="size-3.5" /> रीसेट करा
            </Button>
          </div>
        </SectionCard>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <KpiCard
            label={language === "en" ? "Total Letters" : "एकूण प्राप्त पत्रे"}
            value={kpi.total}
            tone="primary"
            icon={<Inbox className="size-4" />}
          />
          <KpiCard
            label={language === "en" ? "Active Letters (Yellow)" : "सक्रिय पत्रे (पिवळा)"}
            value={kpi.active ?? kpi.pending}
            tone="warning"
            icon={<Clock className="size-4" />}
            href="/letters?status=active"
          />
          <KpiCard
            label={language === "en" ? "Closed Letters (Green)" : "निकाली / बंद पत्रे (हिरवा)"}
            value={kpi.closed}
            tone="success"
            icon={<FileCheck2 className="size-4" />}
            href="/letters?status=closed"
          />
          <KpiCard
            label={language === "en" ? "Escalations" : "एस्कलेशन प्रकरणे"}
            value={kpi.escalated}
            tone="danger"
            icon={<AlertTriangle className="size-4" />}
            href="/letters/escalations"
          />
          <KpiCard
            label={language === "en" ? "Compliance Rate" : "निवारण दर (Compliance)"}
            value={`${kpi.total > 0 ? Math.round(((kpi.closed || 0) / kpi.total) * 100) : 100}%`}
            hint={language === "en" ? "Closed vs Total ratio" : "एकूण पत्रांपैकी निकाली गुणोत्तर"}
          />
        </div>

        <div className="grid gap-3 xl:grid-cols-3">
          <SectionCard
            title={language === "en" ? "Letter Categories (Primary)" : "पत्रांचे वर्गीकरण (मुख्य श्रेणी अनुसार)"}
            description={
              language === "en"
                ? `${fmtNum(kpi.classified ?? 0)} classified · ${fmtNum(kpi.unclassified ?? 0)} unclassified`
                : `${fmtNum(kpi.classified ?? 0)} वर्गीकृत · ${fmtNum(kpi.unclassified ?? 0)} अवर्गीकृत`
            }
            actions={
              <Link href="/letters" className="flex items-center gap-1 text-xs text-primary hover:underline">
                {language === "en" ? "View all" : "सविस्तर पहा"} <ArrowRight className="size-3" />
              </Link>
            }
          >
            <div className="flex items-center gap-3">
              <ResponsiveContainer width="45%" height={210}>
                <PieChart>
                  <Pie data={categories} dataKey="value" nameKey="name" innerRadius={45} outerRadius={78} paddingAngle={2}>
                    {categories.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <ul className="min-w-0 flex-1 space-y-1.5">
                {categories.map((c, i) => (
                  <li key={c.name} className="flex items-center gap-2 text-[11px]">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="min-w-0 flex-1 truncate" data-no-translate>{c.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {fmtNum(c.value)} ({fmtNum((c.value / catTotal) * 100, 1)}%)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </SectionCard>

          <SectionCard title={language === "en" ? "Department Compliance (Active vs Closed)" : "विभागानुसार स्थिती (सक्रिय वि. निकाली)"}>
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={depts} margin={{ left: -18, right: 6, top: 6 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="name" hide />
                <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="active" radius={[4, 4, 0, 0]}>
                  {depts.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <ul className="mt-2 space-y-1">
              {depts.slice(0, 5).map((d, i) => (
                <li key={d.name} className="flex items-center gap-2 text-[11px]">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                  <span className="min-w-0 flex-1 truncate" data-no-translate>{d.name}</span>
                  <span className="tabular-nums text-muted-foreground flex items-center gap-1.5">
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      {fmtNum(d.active ?? d.pending ?? 0)} {language === "en" ? "Active" : "सक्रिय"}
                    </span>
                    <span>·</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {fmtNum(d.closed ?? 0)} {language === "en" ? "Closed" : "बंद"}
                    </span>
                    {d.compliance !== undefined && (
                      <span className="text-[10px] text-muted-foreground">({d.compliance}%)</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard title="प्रलंबित पत्रे (कालावधी अनुसार)">
            <div className="flex items-center gap-3">
              <ResponsiveContainer width="45%" height={210}>
                <PieChart>
                  <Pie data={ageing} dataKey="value" nameKey="name" innerRadius={45} outerRadius={78} paddingAngle={2}>
                    {ageing.map((_, i) => (
                      <Cell key={i} fill={COLORS[(i + 3) % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <ul className="min-w-0 flex-1 space-y-2">
                {ageing.map((a, i) => (
                  <li key={a.name} className="flex items-center gap-2 text-[11px]">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: COLORS[(i + 3) % COLORS.length] }} />
                    <span className="min-w-0 flex-1 truncate">{a.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {fmtNum(a.value)} ({fmtNum((a.value / ageTotal) * 100, 1)}%)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </SectionCard>
        </div>

        {subcategories.length > 0 && (
          <SectionCard
            title={language === "en" ? "Top Subcategories" : "प्रमुख उपवर्गवारी (Subcategories)"}
            description={language === "en" ? "Keyword-matched subcategories across letters" : "कीवर्डनुसार सर्वाधिक पत्रे असणाऱ्या उपवर्गवारी"}
          >
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {subcategories.slice(0, 12).map((sc: any) => (
                <Link
                  key={`${sc.primaryCategoryId}-${sc.name}`}
                  href={`/letters?primaryCategory=${encodeURIComponent(sc.primaryCategoryId || "all")}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs hover:border-primary/40"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium" data-no-translate>{sc.name}</p>
                    <p className="truncate text-[10px] text-muted-foreground" data-no-translate>{sc.primaryCategoryId} · {sc.primaryCategory}</p>
                  </div>
                  <span className="shrink-0 font-mono font-semibold tabular-nums text-primary">{fmtNum(sc.value)}</span>
                </Link>
              ))}
            </div>
          </SectionCard>
        )}
      </div>
    </>
  );
}
