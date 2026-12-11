"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/en/DataTable";
import { FilterBar } from "@/components/en/FilterBar";
import { KpiCard, PageHeader, SlaPill, StatusBadge } from "@/components/en/primitives";
import { fmtDate, fmtNum, slaState } from "@/lib/en/format";
export type LetterRow = any;
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";

export default function Escalations() {
  const router = useRouter();
  const { language } = useTranslation();
  const [kpi, setKpi] = useState({ overdue: 0, escalated: 0, pending: 0, avgResolutionDays: 0 });
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({ overdue: "yes" });
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<LetterRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/dashboard').then(res => {
      if (res.data?.success && res.data?.data?.kpi) {
        const dkpi = res.data.data.kpi;
        setKpi({
          overdue: dkpi.letters?.overdue || 0,
          escalated: dkpi.letters?.escalated || 0,
          pending: dkpi.letters?.pending || 0,
          avgResolutionDays: dkpi.letters?.avgResolutionDays || 0
        });
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    // const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v && v !== "all"));
    apiClient.get("/correspondence/escalations").then((res) => {
      if (res.data?.success) {
        let mapped = res.data.data.map((e: any) => {
          const l = e.Letter;
          return {
            id: l.id,
            reference: l.reference_number || "—",
            subject: l.subject || "—",
            departmentNameMr: l.sender_department || "—",
            ownerNameMr: l.Assignee ? l.Assignee.name : "—",
            escalationLevel: e.level || 1,
            status: l.status === 'PENDING' ? 'प्रलंबित' : l.status === 'DISPATCHED' ? 'निकाली' : l.status === 'IN_PROGRESS' ? 'प्रक्रियेत' : 'नोंदणीकृत',
            dueAt: l.due_date || new Date().toISOString(),
            receivedAt: l.received_date || l.createdAt,
          };
        });

        if (search) {
          mapped = mapped.filter((r: any) => 
            r.reference.toLowerCase().includes(search.toLowerCase()) || 
            r.subject.toLowerCase().includes(search.toLowerCase())
          );
        }

        setRows(mapped);
        setTotal(mapped.length);
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [search, filters, page]);

  const columns: Column<LetterRow>[] = [
    { key: "reference", header: "संदर्भ", render: (r) => <span className="font-medium text-primary">{r.reference}</span> },
    {
      key: "subject",
      header: "विषय",
      className: "max-w-80",
      render: (r) => <span className="line-clamp-1 text-xs">{r.subject}</span>,
    },
    { key: "departmentNameMr", header: "विभाग", render: (r) => <span className="text-xs">{r.departmentNameMr}</span> },
    { key: "ownerNameMr", header: "अधिकारी", render: (r) => <span className="text-xs">{r.ownerNameMr}</span> },
    {
      key: "escalationLevel",
      header: "स्तर",
      render: (r) => (
        <Badge variant={r.escalationLevel >= 2 ? "destructive" : "outline"} className="text-[10px]">
          {`स्तर ${r.escalationLevel}`}
        </Badge>
      ),
    },
    { key: "status", header: "स्थिती", render: (r) => <StatusBadge status={r.status} /> },
    { key: "dueAt", header: "मुदत", render: (r) => <SlaPill sla={slaState(r.dueAt, r.receivedAt)} /> },
    {
      key: "actions",
      header: "कार्यवाही",
      align: "right",
      render: (r) => (
        <Button
          size="sm"
          variant="outline"
          className="h-7 gap-1 text-xs"
          onClick={(e) => {
            e.stopPropagation();
            apiClient
              .post(`/correspondence/letters/${r.id}/remind`)
              .then(() => toast.success(`${r.reference} — स्मरणपत्र पाठविले`))
              .catch(() => toast.error("स्मरणपत्र पाठवण्यात त्रुटी"));
          }}
        >
          <BellRing className="size-3" /> स्मरण
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="एस्कलेशन कक्ष"
        subtitle={`${fmtNum(kpi.overdue)} प्रकरणे मुदतबाह्य · ${fmtNum(kpi.escalated)} एस्कलेटेड · आजची स्थिती ${fmtDate(new Date())}`}
        breadcrumbs={[
          { label: "मुख्यपृष्ठ", href: "/dashboard" },
          { label: "पत्र नोंदवही", href: "/letters" },
          { label: "एस्कलेशन" },
        ]}
      />
      <div className="space-y-3 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="मुदतबाह्य" value={kpi.overdue} tone="danger" />
          <KpiCard label="एस्कलेटेड" value={kpi.escalated} tone="warning" />
          <KpiCard label="प्रलंबित" value={kpi.pending} />
          <KpiCard label="सरासरी निपटारा" value={`${kpi.avgResolutionDays} दिवस`} tone="success" />
        </div>
        <FilterBar
          search={search}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="संदर्भ अथवा विषय शोधा…"
          filters={[
            {
              key: "overdue",
              label: "मुदत",
              options: [
                { value: "yes", label: "मुदतबाह्य" },
                { value: "no", label: "मुदतीत" },
              ],
            },
            {
              key: "priority",
              label: "प्राधान्य",
              translateOptions: false,
              options: [
                { value: "अत्यंत तातडीचे", label: "अत्यंत तातडीचे" },
                { value: "तातडीचे", label: "तातडीचे" },
                { value: "सामान्य", label: "सामान्य" },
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
          pageSize={15}
          loading={loading}
          dense
          onPageChange={setPage}
          onRowClick={(r) => router.push(`/letters/${r.id}`)}
          rowKey={(r) => r.id}
          emptyTitle="कोणतेही एस्कलेशन नाही"
          emptyDescription="सध्या मुदतबाह्य प्रकरणे आढळली नाहीत."
        />
      </div>
    </>
  );
}
