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
import { EVENT_STATUSES } from "@/lib/en/constants";
import { apiClient } from "@/lib/axios";

export type EventRow = any;
import { useTranslation } from "@/i18n/i18n";

export default function EventsList() {
  const router = useRouter();
  const { language } = useTranslation();

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sortBy, setSortBy] = useState("scheduledAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [rows, setRows] = useState<EventRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [kpi, setKpi] = useState({ total: 0, invitations: 0, approved: 0, rejected: 0 });
  const [mastersData, setMastersData] = useState<{ districts: any[] }>({ districts: [] });

  useEffect(() => {
    apiClient.get('/events/kpis').then((res) => {
      if (res.data?.success) setKpi(res.data.data);
    }).catch(console.error);
    
    apiClient.get('/masters').then((res) => {
      if (res.data?.success) setMastersData(res.data.data);
    }).catch(console.error);
  }, []);

  useEffect(() => {
    setLoading(true);
    const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v && v !== "all"));
    apiClient.get('/events', {
      params: { page, pageSize, search, sortBy, sortDir, ...active }
    }).then((res) => {
      if (res.data?.success) {
        setRows(res.data.rows || []);
        setTotal(res.data.total || 0);
      }
      setLoading(false);
    }).catch((err) => {
      console.error(err);
      setLoading(false);
    });
  }, [search, filters, page, pageSize, sortBy, sortDir]);

  const columns: Column<EventRow>[] = [
    { key: "reference", header: "Reference", sortable: true, render: (r) => <span className="font-medium text-primary">{r.reference}</span> },
    {
      key: "title",
      header: "कार्यक्रम / आयोजक",
      className: "max-w-80",
      render: (r) => (
        <div className="min-w-0">
          <span className="line-clamp-1">{r.title}</span>
          <span className="block text-[11px] text-muted-foreground line-clamp-1">
            {r.organiser}
          </span>
        </div>
      ),
    },
    { key: "districtNameMr", header: "District", render: (r) => <span className="text-xs">{r.districtNameMr}</span> },
    { key: "venue", header: "स्थळ", render: (r) => <span className="text-xs">{r.venue}</span> },
    { 
      key: "majorPresence", 
      header: "प्रमुख उपस्थिती", 
      render: (r) => <span className="text-xs">{r.majorPresence || 'Hon. Minister'}</span> 
    },
    { 
      key: "document", 
      header: "Document", 
      render: () => <span className="text-xs text-muted-foreground">—</span> 
    },
    { 
      key: "priority", 
      header: "Priority", 
      render: (r) => (
        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${r.priority === 'Critical' ? 'border-red-200 text-red-600 bg-red-50' : r.priority === 'Urgent' ? 'border-orange-200 text-orange-600 bg-orange-50' : 'border-slate-200 text-slate-600 bg-slate-50'}`}>
          {r.priority || 'Normal'}
        </span>
      )
    },
    { key: "status", header: "Status", sortable: true, render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "scheduledAt",
      header: "Date and Time",
      sortable: true,
      align: "right",
      render: (r) => (
        <div className="text-right">
          <span className="text-xs tabular-nums block">{fmtDate(r.scheduledAt)}</span>
          <span className="text-[10px] text-muted-foreground">{r.daysToEvent >= 0 ? `${r.daysToEvent} days left` : `${Math.abs(r.daysToEvent)} days ago`}</span>
        </div>
      ),
    }
  ];

  return (
    <>
      <PageHeader
        title="शासकीय कार्यक्रम"
        subtitle={language === "en" ? `Total ${fmtNum(kpi.total)} Programmes · ${fmtNum(kpi.approved)} Approved` : `एकूण ${fmtNum(kpi.total)} कार्यक्रम · ${fmtNum(kpi.approved)} मंजूर`}
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "कार्यक्रम व्यवस्थापन" }]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => {
                const csv = toCsv(rows as unknown as Record<string, unknown>[], [
                  { key: "reference", label: "संदर्भ" },
                  { key: "title", label: "कार्यक्रम" },
                  { key: "organiser", label: "आयोजक" },
                  { key: "districtNameMr", label: "जिल्हा" },
                  { key: "venue", label: "ठिकाण" },
                  { key: "status", label: "स्थिती" },
                  { key: "scheduledAt", label: "दिनांक" },
                ]);
                downloadCsv(`events-${Date.now()}.csv`, csv);
              }}
            >
              <Download className="size-3.5" /> निर्यात
            </Button>
            <Button size="sm" className="gap-1" asChild>
              <Link href="/events/new">
                <Plus className="size-3.5" /> कार्यक्रम नोंदणी
              </Link>
            </Button>
          </>
        }
      />
      <div className="space-y-3 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="एकूण आमंत्रणे" value={kpi.total} tone="primary" />
          <KpiCard label="नवीन / छाननीत" value={kpi.invitations} tone="warning" />
          <KpiCard label="मंजूर / नियोजित" value={kpi.approved} tone="success" />
          <KpiCard label="नाकारलेले" value={kpi.rejected} tone="danger" />
        </div>
        <FilterBar
          search={search}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="संदर्भ, कार्यक्रम, आयोजक शोधा…"
          filters={[
            { key: "status", label: "स्थिती", translateOptions: false, options: EVENT_STATUSES.map((s: string) => ({ value: s, label: s })) },
            { key: "priority", label: "Priority", translateOptions: false, options: [{value: "Normal", label: "Normal"}, {value: "Urgent", label: "Urgent"}, {value: "Critical", label: "Critical"}] },
            { key: "districtId", label: "जिल्हा", translateOptions: false, options: mastersData.districts.map((d) => ({ value: d.id, label: d.nameMr })) },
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
          onRowClick={(r) => router.push(`/events/${r.id}`)}
          rowKey={(r) => r.id}
        />
      </div>
    </>
  );
}
