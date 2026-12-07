"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/en/DataTable";
import { FilterBar } from "@/components/en/FilterBar";
import { KpiCard, PageHeader, StatusBadge } from "@/components/en/primitives";
import { downloadCsv, fmtDate, fmtNum, toCsv } from "@/lib/en/format";
import { MEETING_STATUSES } from "@/lib/en/masters";
import { meetingKpis, listMeetings, logExport, decorateMeeting, type MeetingRow } from "@/lib/en/services";
import { auditCtx } from "@/lib/en/auth";
import { useDbVersion } from "@/lib/en/use-db";
import { useTranslation } from "@/i18n/i18n";

import { apiClient } from "@/lib/axios";

export default function MeetingsList() {
  useDbVersion();
  const router = useRouter();
  const { language } = useTranslation();
  const [kpi, setKpi] = useState({ total: 0, scheduled: 0, completed: 0, postponed: 0, cancelled: 0, pendingRequests: 0, agendaReady: 0, momCompliance: 0 });
  
  useEffect(() => {
    apiClient.get('/meetings/kpis').then(res => {
      const kpis = res.data.success ? res.data.data : { total: 0, scheduled: 0, completed: 0, postponed: 0, cancelled: 0, pendingRequests: 0 };
      setKpi({ ...kpis, agendaReady: 0, momCompliance: 0 });
    }).catch(console.error);
  }, []);

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sortBy, setSortBy] = useState("scheduledAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [rows, setRows] = useState<MeetingRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v && v !== "all"));
    
    // Instead of listMeetings, use apiClient directly
    const params = { page, pageSize, search, sortBy, sortDir, ...active };
    apiClient.get('/meetings', { params }).then(res => {
      const json = res.data;
      if (json.success) {
        setRows((json.rows || []).map(decorateMeeting));
        setTotal(json.total || 0);
      }
    }).catch(console.error).finally(() => setLoading(false));
  }, [search, filters, page, pageSize, sortBy, sortDir]);

  const columns: Column<MeetingRow>[] = [
    { key: "reference", header: "संदर्भ", sortable: true, render: (r) => <span className="font-medium text-primary">{r.reference}</span> },
    {
      key: "title",
      header: "विषय / समिती",
      className: "max-w-80",
      render: (r) => (
        <div className="min-w-0">
          <span className="line-clamp-1">{r.title}</span>
          <span className="block text-[11px] text-muted-foreground">
            {r.departmentNameMr ?? "—"}
          </span>
        </div>
      ),
    },
    { key: "chairNameMr", header: "अध्यक्ष", render: (r) => <span className="text-xs">{r.chairNameMr}</span> },
    { key: "venue", header: "ठिकाण", render: (r) => <span className="text-xs">{r.venue}</span> },
    { key: "participantCount", header: "सहभागी", align: "right", render: (r) => <span className="text-xs">{r.participantCount}</span> },
    { key: "status", header: "स्थिती", sortable: true, render: (r) => <StatusBadge status={r.status} /> },
    { key: "momStatus", header: "इतिवृत्त", render: (r) => <StatusBadge status={r.momStatus} /> },
    {
      key: "scheduledAt",
      header: "दिनांक",
      sortable: true,
      align: "right",
      render: (r) => <span className="text-xs tabular-nums">{fmtDate(r.scheduledAt)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="बैठक नोंदवही"
        subtitle={`एकूण ${fmtNum(kpi.total)} बैठका · ${fmtNum(kpi.scheduled)} नियोजित · ${fmtNum(kpi.completed)} पूर्ण`}
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "बैठक व्यवस्थापन" }]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => {
                const csv = toCsv(rows as unknown as Record<string, unknown>[], [
                  { key: "reference", label: "संदर्भ" },
                  { key: "title", label: "विषय" },
                  { key: "committeeNameMr", label: "समिती" },
                  { key: "chairNameMr", label: "अध्यक्ष" },
                  { key: "venue", label: "ठिकाण" },
                  { key: "status", label: "स्थिती" },
                  { key: "scheduledAt", label: "दिनांक" },
                ]);
                downloadCsv(`meetings-${Date.now()}.csv`, csv);
                logExport(auditCtx(), "meetings", "बैठक यादी निर्यात", rows.length);
              }}
            >
              <Download className="size-3.5" /> निर्यात
            </Button>
            <Button size="sm" className="gap-1" asChild>
              <Link href="/meetings/new">
                <Plus className="size-3.5" /> बैठक नियोजन
              </Link>
            </Button>
          </>
        }
      />
      <div className="space-y-3 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <KpiCard label="एकूण" value={kpi.total} tone="primary" />
          <KpiCard label="नियोजित" value={kpi.scheduled} tone="warning" />
          <KpiCard label="पूर्ण" value={kpi.completed} tone="success" />
          <KpiCard label="रद्द/स्थगित" value={kpi.cancelled + kpi.postponed} tone="danger" />
          <KpiCard label="विनंत्या" value={kpi.pendingRequests} />
        </div>
        <FilterBar
          search={search}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="संदर्भ, विषय, समिती शोधा…"
          filters={[
            { key: "status", label: "स्थिती", translateOptions: false, options: MEETING_STATUSES.map((s: string) => ({ value: s, label: s })) },
          ]}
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
          total={total}
          page={page}
          pageSize={pageSize}
          loading={loading}
          dense
          sortBy={sortBy}
          sortDir={sortDir}
          onSort={(k) => {
            if (k === sortBy) setSortDir(sortDir === "asc" ? "desc" : "asc");
            else {
              setSortBy(k);
              setSortDir("desc");
            }
          }}
          onPageChange={setPage}
          onPageSizeChange={(s) => {
            setPageSize(s);
            setPage(1);
          }}
          onRowClick={(r) => router.push(`/meetings/${r.id}`)}
          rowKey={(r) => r.id}
        />
      </div>
    </>
  );
}
