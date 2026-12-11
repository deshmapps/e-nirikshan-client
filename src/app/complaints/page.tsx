"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/en/DataTable";
import { FilterBar } from "@/components/en/FilterBar";
import { KpiCard, PageHeader, SlaPill, StatusBadge } from "@/components/en/primitives";
import { downloadCsv, fmtDate, fmtNum, slaState, toCsv } from "@/lib/en/format";
import { COMPLAINT_STATUSES, PRIORITIES } from "@/lib/en/constants";
import { logExport, type ComplaintRow } from "@/lib/en/services";
import { auditCtx } from "@/lib/en/auth";
import { apiClient } from "@/lib/axios";

export default function ComplaintsList() {
  const router = useRouter();
  const [districts, setDistricts] = useState<any[]>([]);
  const [kpi, setKpi] = useState({ total: 0, pending: 0, resolved: 0, reopened: 0, overdue: 0 });
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sortBy, setSortBy] = useState("receivedAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [rows, setRows] = useState<ComplaintRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get("/masters").then((res) => {
      if (res.data?.success) setDistricts(res.data.data?.districts || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    apiClient.get("/complaints").then((res) => {
      if (res.data?.success) {
        const allRaw = res.data.data || [];
        const mapped = allRaw.map((c: any) => ({
          id: c.id,
          reference: c.reference_number || "—",
          subject: c.subject || "—",
          applicantName: c.applicant_name || "—",
          applicantMobile: c.contact_number || c.applicant_mobile || "—",
          categoryNameMr: c.category || "—",
          districtNameMr: c.Constituency?.region || c.district || "—",
          ownerNameMr: c.Assignee ? c.Assignee.name : "—",
          channel: c.channel || "—",
          priority: c.priority === 'IMMEDIATE' ? 'अत्यंत तातडीचे' : c.priority === 'URGENT' ? 'तातडीचे' : 'सामान्य',
          status: c.status === 'RESOLVED' ? 'निवारण' : c.status === 'IN_PROGRESS' ? 'प्रक्रियेत' : c.status === 'REJECTED' ? 'बंद' : 'नोंदणीकृत',
          dueAt: c.due_date || new Date().toISOString(),
          receivedAt: c.received_date || c.createdAt,
        }));

        setKpi({
          total: mapped.length,
          pending: mapped.filter((r: any) => ["नोंदणीकृत", "प्रक्रियेत", "प्रलंबित"].includes(r.status)).length,
          resolved: mapped.filter((r: any) => ["निवारण", "बंद"].includes(r.status)).length,
          reopened: mapped.filter((r: any) => r.status === "पुनःउघडलेली").length,
          overdue: mapped.filter((r: any) => !["निवारण", "बंद"].includes(r.status) && slaState(r.dueAt, r.receivedAt, false).overdue).length,
        });

        let filteredRows = mapped;
        if (search) {
          filteredRows = filteredRows.filter((r: any) => 
            r.reference.toLowerCase().includes(search.toLowerCase()) || 
            r.subject.toLowerCase().includes(search.toLowerCase()) ||
            r.applicantName.toLowerCase().includes(search.toLowerCase())
          );
        }

        filteredRows.sort((a: any, b: any) => {
            let valA = a[sortBy];
            let valB = b[sortBy];
            if (valA < valB) return sortDir === "asc" ? -1 : 1;
            if (valA > valB) return sortDir === "asc" ? 1 : -1;
            return 0;
        });

        setRows(filteredRows);
        setTotal(filteredRows.length);
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [search, filters, page, pageSize, sortBy, sortDir]);

  const columns: Column<ComplaintRow>[] = [
    { key: "reference", header: "संदर्भ", sortable: true, render: (r) => <span className="font-medium text-primary">{r.reference}</span> },
    {
      key: "subject",
      header: "विषय / अर्जदार",
      className: "max-w-80",
      render: (r) => (
        <div className="min-w-0">
          <span className="line-clamp-1">{r.subject}</span>
          <span className="block text-[11px] text-muted-foreground">
            {r.applicantName} · {r.applicantMobile}
          </span>
        </div>
      ),
    },
    { key: "categoryNameMr", header: "वर्गवारी", render: (r) => <span className="text-xs">{r.categoryNameMr}</span> },
    { key: "districtNameMr", header: "जिल्हा", render: (r) => <span className="text-xs">{r.districtNameMr}</span> },
    { key: "ownerNameMr", header: "अधिकारी", render: (r) => <span className="text-xs">{r.ownerNameMr}</span> },
    { key: "channel", header: "माध्यम", render: (r) => <span className="text-xs">{r.channel}</span> },
    { key: "priority", header: "प्राधान्य", render: (r) => <StatusBadge status={r.priority} /> },
    { key: "status", header: "स्थिती", sortable: true, render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "dueAt",
      header: "मुदत",
      sortable: true,
      render: (r) => <SlaPill sla={slaState(r.dueAt, r.receivedAt, ["निवारण", "बंद"].includes(r.status))} />,
    },
    {
      key: "receivedAt",
      header: "नोंद दिनांक",
      sortable: true,
      align: "right",
      render: (r) => <span className="text-xs tabular-nums">{fmtDate(r.receivedAt)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="अर्ज नोंदवही"
        subtitle={`एकूण ${fmtNum(kpi.total)} तक्रारी · ${fmtNum(kpi.pending)} प्रलंबित · ${fmtNum(kpi.overdue)} मुदतबाह्य`}
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "अर्ज निवारण" }]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => {
                const csv = toCsv(rows as unknown as Record<string, unknown>[], [
                  { key: "reference", label: "संदर्भ" },
                  { key: "subject", label: "विषय" },
                  { key: "applicantName", label: "अर्जदार" },
                  { key: "districtNameMr", label: "जिल्हा" },
                  { key: "status", label: "स्थिती" },
                  { key: "dueAt", label: "मुदत" },
                ]);
                downloadCsv(`complaints-${Date.now()}.csv`, csv);
                logExport(auditCtx(), "complaints", "तक्रार यादी निर्यात", rows.length);
              }}
            >
              <Download className="size-3.5" /> निर्यात
            </Button>
            <Button size="sm" className="gap-1" asChild>
              <Link href="/complaints/new">
                <Plus className="size-3.5" /> नवीन अर्ज
              </Link>
            </Button>
          </>
        }
      />
      <div className="space-y-3 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <KpiCard label="एकूण" value={kpi.total} tone="primary" />
          <KpiCard label="प्रलंबित" value={kpi.pending} tone="warning" />
          <KpiCard label="निवारण" value={kpi.resolved} tone="success" />
          <KpiCard label="पुनःउघडलेल्या" value={kpi.reopened} />
          <KpiCard label="मुदतबाह्य" value={kpi.overdue} tone="danger" />
        </div>
        <FilterBar
          search={search}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="संदर्भ, विषय, अर्जदार अथवा भ्रमणध्वनी शोधा…"
          filters={[
            { key: "status", label: "स्थिती", translateOptions: false, options: COMPLAINT_STATUSES.map((s: string) => ({ value: s, label: s })) },
            { key: "priority", label: "प्राधान्य", translateOptions: false, options: PRIORITIES.map((s: string) => ({ value: s, label: s })) },
            { key: "districtId", label: "जिल्हा", translateOptions: false, options: districts.map((d) => ({ value: d.id, label: d.nameMr })) },
            {
              key: "overdue",
              label: "मुदत",
              options: [
                { value: "yes", label: "मुदतबाह्य" },
                { value: "no", label: "मुदतीत" },
              ],
            },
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
          onRowClick={(r) => router.push(`/complaints/${r.id}`)}
          rowKey={(r) => r.id}
        />
      </div>
    </>
  );
}








