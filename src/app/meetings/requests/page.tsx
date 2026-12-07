"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/en/DataTable";
import { FilterBar } from "@/components/en/FilterBar";
import { PageHeader, StatusBadge } from "@/components/en/primitives";
import { fmtDate } from "@/lib/en/format";
import { useTranslation } from "@/i18n/i18n";
import { apiClient } from "@/lib/axios";
import { toast } from "sonner";

export default function MeetingRequestsList() {
  const router = useRouter();
  const { language } = useTranslation();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRequests();
  }, [search, filters, page, pageSize, sortBy, sortDir]);

  const fetchRequests = () => {
    setLoading(true);
    const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v && v !== "all"));

    const params = { page, pageSize, search, sortBy, sortDir, ...active };
    apiClient.get('/meetings/all/requests', { params }).then((res) => {
      if (res.data.success) {
        setRows(res.data.data || []);
        setTotal(res.data.data ? res.data.data.length : 0);
      }
    }).catch(console.error).finally(() => setLoading(false));
  };

  const handleDecision = async (id: string, decision: 'approve' | 'reject') => {
    try {
      const res = await apiClient.put(`/meetings/requests/${id}/decision`, { decision });
      if (res.data.success) {
        toast.success(language === 'en' ? 'Decision updated' : 'निर्णय अद्ययावत केला');
        fetchRequests();
      } else {
        toast.error(res.data.message || 'Error updating decision');
      }
    } catch (error) {
      console.error(error);
      toast.error('Error updating decision');
    }
  };

  const columns: Column<any>[] = [
    { key: "reference", header: "संदर्भ", sortable: true, render: (r) => <span className="font-medium text-primary">{r.reference}</span> },
    {
      key: "subject",
      header: "विषय",
      className: "max-w-80",
      render: (r) => (
        <div className="min-w-0">
          <span className="line-clamp-1">{r.subject}</span>
          <span className="block text-[11px] text-muted-foreground line-clamp-1">
            {r.decisionNote ?? "—"}
          </span>
        </div>
      ),
    },
    { key: "departmentNameMr", header: "विभाग", render: (r) => <span className="text-xs">{r.departmentNameMr}</span> },
    { key: "status", header: "स्थिती", sortable: true, render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "createdAt",
      header: "विनंती दिनांक",
      sortable: true,
      align: "right",
      render: (r) => <span className="text-xs tabular-nums">{fmtDate(r.createdAt)}</span>,
    },
    {
      key: "id",
      header: "",
      align: "right",
      render: (r) => (
        r.status === "नवीन" || r.status === "छाननीत" ? (
          <div className="flex justify-end gap-1">
            <Button size="icon" variant="ghost" className="size-6 text-success hover:text-success hover:bg-success/10" onClick={() => handleDecision(r.id, 'approve')}><Check className="size-3" /></Button>
            <Button size="icon" variant="ghost" className="size-6 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDecision(r.id, 'reject')}><X className="size-3" /></Button>
          </div>
        ) : null
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="बैठक विनंत्या"
        subtitle={language === "en" ? "Review and manage meeting requests" : "बैठक विनंत्यांचे पुनरावलोकन आणि व्यवस्थापन"}
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "बैठक व्यवस्थापन", href: "/meetings" }, { label: "बैठक विनंत्या" }]}
      />
      <div className="space-y-3 p-4 sm:p-6">
        <FilterBar
          search={search}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="संदर्भ, विषय शोधा…"
          filters={[
            { key: "status", label: "स्थिती", translateOptions: false, options: ["नवीन", "छाननीत", "नियोजित", "नाकारली"].map((s) => ({ value: s, label: s })) },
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
          rowKey={(r) => r.id}
        />
      </div>
    </>
  );
}
