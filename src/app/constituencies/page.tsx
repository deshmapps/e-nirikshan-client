"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Download, HardHat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { DataTable, type Column } from "@/components/en/DataTable";
import { FilterBar } from "@/components/en/FilterBar";
import { KpiCard, PageHeader, SectionCard } from "@/components/en/primitives";
import { downloadCsv, fmtINR, fmtNum, toCsv } from "@/lib/en/format";
import { logExport } from "@/lib/en/services";
import { auditCtx } from "@/lib/en/auth";
import { apiClient } from "@/lib/axios";

export interface ConstituencyRollupRow {
  id: string;
  taluka: string;
  village: string;
  representative: string;
  fresh: number;
  pending: number;
  completed: number;
  admin: number;
  development: number;
  works: number;
  sanctioned: number;
  spent: number;
  total: number;
  resolutionPct: number;
}

export default function ConstituencyOverview() {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [rowsData, setRowsData] = useState<ConstituencyRollupRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get("/constituencies")
      .then((res) => {
        if (res.data?.success) {
          const constituencies = res.data.data || [];
          const mapped: ConstituencyRollupRow[] = constituencies
            .map((c: any) => {
              const works = c.ConstituencyWorks || [];
              const complaints = c.Complaints || [];

              const fresh = complaints.filter((co: any) => co.status === "NEW").length;
              const pending = complaints.filter((co: any) => co.status === "IN_PROGRESS").length;
              const completed = complaints.filter((co: any) => co.status === "RESOLVED").length;
              const totalComplaints = fresh + pending + completed;

              const admin = works.filter((w: any) => w.work_type === "प्रशासकीय" || String(w.title || "").includes("प्रशासकीय")).length;
              const development = works.length - admin;
              const sanctioned = works.reduce((s: number, w: any) => s + (parseFloat(w.budget) || 0), 0);
              const spent = works.reduce((s: number, w: any) => s + (parseFloat(w.spent) || 0), 0);

              return {
                id: c.id,
                village: c.name,
                taluka: c.region || "—",
                representative: c.representative_name || "—",
                fresh,
                pending,
                completed,
                admin,
                development,
                works: works.length,
                sanctioned,
                spent,
                total: totalComplaints,
                resolutionPct: totalComplaints > 0 ? Math.round((completed / totalComplaints) * 100) : 0,
              };
            })
            .sort((a: ConstituencyRollupRow, b: ConstituencyRollupRow) => b.total - a.total);
          setRowsData(mapped);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const regionRollups = useMemo(() => {
    const map = new Map<string, { taluka: string; count: number; total: number; works: number; fresh: number; pending: number; completed: number; admin: number; development: number; sanctioned: number; spent: number; resolutionPct: number }>();
    for (const r of rowsData) {
      const key = r.taluka || "इतर";
      const cur = map.get(key) || {
        taluka: key,
        count: 0,
        total: 0,
        works: 0,
        fresh: 0,
        pending: 0,
        completed: 0,
        admin: 0,
        development: 0,
        sanctioned: 0,
        spent: 0,
        resolutionPct: 0,
      };
      cur.count += 1;
      cur.total += r.total;
      cur.works += r.works;
      cur.fresh += r.fresh;
      cur.pending += r.pending;
      cur.completed += r.completed;
      cur.admin += r.admin;
      cur.development += r.development;
      cur.sanctioned += r.sanctioned;
      cur.spent += r.spent;
      cur.resolutionPct = cur.total > 0 ? Math.round((cur.completed / cur.total) * 100) : 0;
      map.set(key, cur);
    }
    return Array.from(map.values());
  }, [rowsData]);

  const regionOptions = useMemo(
    () => Array.from(new Set(rowsData.map((r) => r.taluka).filter(Boolean))),
    [rowsData],
  );

  const filtered = rowsData.filter((v) => {
    if (search && !`${v.village} ${v.taluka} ${v.representative}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (filters["taluka"] && filters["taluka"] !== "all" && v.taluka !== filters["taluka"]) return false;
    return true;
  });
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const fresh = rowsData.reduce((s, v) => s + v.fresh, 0);
  const pending = rowsData.reduce((s, v) => s + v.pending, 0);
  const completed = rowsData.reduce((s, v) => s + v.completed, 0);
  const admin = rowsData.reduce((s, v) => s + v.admin, 0);
  const development = rowsData.reduce((s, v) => s + v.development, 0);

  const columns: Column<ConstituencyRollupRow>[] = [
    { key: "village", header: "मतदारसंघ / गाव", render: (r) => <span className="text-xs font-medium">{r.village}</span> },
    { key: "taluka", header: "प्रांत / विभाग", render: (r) => <span className="text-xs text-muted-foreground">{r.taluka}</span> },
    { key: "fresh", header: "नवीन अर्ज", align: "right", render: (r) => <span className="text-xs tabular-nums text-primary">{fmtNum(r.fresh)}</span> },
    { key: "pending", header: "प्रलंबित", align: "right", render: (r) => <span className="text-xs font-medium tabular-nums text-warning-foreground">{fmtNum(r.pending)}</span> },
    { key: "completed", header: "पूर्ण झालेले", align: "right", render: (r) => <span className="text-xs tabular-nums">{fmtNum(r.completed)}</span> },
    { key: "admin", header: "प्रशासकीय", align: "right", render: (r) => <span className="text-xs tabular-nums">{fmtNum(r.admin)}</span> },
    { key: "development", header: "विकासकामे", align: "right", render: (r) => <span className="text-xs tabular-nums">{fmtNum(r.development)}</span> },
    {
      key: "resolutionPct",
      header: "निवारण प्रमाण",
      render: (r) => (
        <div className="flex w-32 items-center gap-2">
          <Progress value={r.resolutionPct} className="h-1.5" />
          <span className="text-[11px] tabular-nums text-muted-foreground">{r.resolutionPct}%</span>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="मतदारसंघ आढावा"
        subtitle={`एकूण ${fmtNum(rowsData.length)} मतदारसंघ (PostgreSQL Live)`}
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "मतदारसंघ आढावा" }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1">
              <Link href="/constituencies/works">
                <HardHat className="size-3.5" /> कामाचा आढावा
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => {
                const csv = toCsv(filtered as unknown as Record<string, unknown>[], [
                  { key: "taluka", label: "प्रांत" },
                  { key: "village", label: "मतदारसंघ" },
                  { key: "fresh", label: "नवीन अर्ज" },
                  { key: "pending", label: "प्रलंबित" },
                  { key: "completed", label: "पूर्ण" },
                  { key: "admin", label: "प्रशासकीय" },
                  { key: "development", label: "विकासकामे" },
                  { key: "resolutionPct", label: "निवारण%" },
                ]);
                downloadCsv(`constituencies-${Date.now()}.csv`, csv);
                logExport(auditCtx(), "constituencies", "मतदारसंघ आढावा निर्यात", filtered.length);
              }}
            >
              <Download className="size-3.5" /> निर्यात
            </Button>
          </div>
        }
      />

      <div className="space-y-3 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="नवीन अर्ज" value={fmtNum(fresh)} tone="primary" />
          <KpiCard label="प्रलंबित" value={fmtNum(pending)} tone="warning" />
          <KpiCard label="पूर्ण झालेले" value={fmtNum(completed)} tone="success" />
          <KpiCard label="प्रशासकीय / विकासकामे" value={`${fmtNum(admin)} / ${fmtNum(development)}`} />
        </div>

        {regionRollups.length > 0 && (
          <div className="grid gap-3 lg:grid-cols-2">
            {regionRollups.map((t) => (
              <SectionCard
                key={t.taluka}
                title={`प्रांत / विभाग — ${t.taluka}`}
                description={`${fmtNum(t.count)} मतदारसंघ · ${fmtNum(t.total)} एकूण प्रकरणे · ${fmtNum(t.works)} कामे`}
              >
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { l: "नवीन अर्ज", v: t.fresh },
                    { l: "प्रलंबित", v: t.pending },
                    { l: "पूर्ण झालेले", v: t.completed },
                    { l: "प्रशासकीय", v: t.admin },
                    { l: "विकासकामे", v: t.development },
                    { l: "निवारण %", v: t.resolutionPct },
                  ].map((x) => (
                    <div key={x.l} className="rounded-lg border border-border bg-muted/30 px-2.5 py-2">
                      <span className="block text-[11px] text-muted-foreground">{x.l}</span>
                      <span className="block text-sm font-semibold tabular-nums">{fmtNum(x.v)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span>मंजूर निधी: <b className="text-foreground">{fmtINR(t.sanctioned)}</b></span>
                  <span>खर्च: <b className="text-foreground">{fmtINR(t.spent)}</b></span>
                </div>
                <Progress value={t.sanctioned ? Math.min(100, (t.spent / t.sanctioned) * 100) : 0} className="mt-2 h-1.5" />
              </SectionCard>
            ))}
          </div>
        )}

        <FilterBar
          search={search}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="मतदारसंघ, प्रांत अथवा प्रतिनिधी शोधा…"
          filters={[{ key: "taluka", label: "प्रांत", translateOptions: false, options: regionOptions.map((t) => ({ value: t, label: t })) }]}
          values={filters}
          onChange={(k, v) => {
            setFilters((p) => ({ ...p, [k]: v }));
            setPage(1);
          }}
          onReset={() => {
            setFilters({});
            setSearch("");
          }}
        />

        <DataTable
          columns={columns}
          rows={rows}
          loading={loading}
          total={filtered.length}
          page={page}
          pageSize={pageSize}
          dense
          onPageChange={setPage}
          onPageSizeChange={(s) => {
            setPageSize(s);
            setPage(1);
          }}
          rowKey={(r) => r.id}
        />
      </div>
    </>
  );
}
