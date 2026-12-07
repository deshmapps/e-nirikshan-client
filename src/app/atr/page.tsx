"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/en/DataTable";
import { FilterBar } from "@/components/en/FilterBar";
import { PageHeader, StatusBadge } from "@/components/en/primitives";
import { downloadCsv, fmtDate, fmtNum, toCsv } from "@/lib/en/format";
import { auditCtx } from "@/lib/en/auth";
import { useTranslation } from "@/i18n/i18n";
import { logExport } from "@/lib/en/services";
import { apiClient } from "@/lib/axios";

export default function ATRList() {
  const router = useRouter();
  const { language } = useTranslation();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v && v !== "all"));
    const params = { page, pageSize, search, ...active };
    
    apiClient.get('/atr', { params })
      .then(res => {
        const json = res.data;
        if (json.success) {
          setRows(json.rows || []);
          setTotal(json.total || 0);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [search, filters, page, pageSize]);

  const columns: Column<any>[] = [
    { key: "meetingRef", header: "बैठक संदर्भ", render: (r) => <span className="text-xs text-muted-foreground">{r.meetingRef}</span> },
    {
      key: "action",
      header: "विषय / कार्यवाही",
      className: "max-w-80",
      render: (r) => (
        <div className="min-w-0">
          <span className="line-clamp-1 font-medium">{r.action}</span>
          <span className="block text-[11px] text-muted-foreground line-clamp-1">
            {r.meetingTitle}
          </span>
        </div>
      ),
    },
    { key: "status", header: "स्थिती", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "dueAt",
      header: "मुदत",
      align: "right",
      render: (r) => <span className="text-xs tabular-nums">{fmtDate(r.dueAt)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="कार्यवाही अहवाल (ATR)"
        subtitle={language === "en" ? "Action Taken Report" : "कृती अहवाल व्यवस्थापन"}
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "कार्यवाही अहवाल" }]}
        actions={
          <Button
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={() => {
              const csv = toCsv(rows, [
                { key: "meetingRef", label: "बैठक संदर्भ" },
                { key: "subject", label: "विषय" },
                { key: "status", label: "स्थिती" },
                { key: "dueAt", label: "मुदत" },
              ]);
              downloadCsv(`atr-${Date.now()}.csv`, csv);
              logExport(auditCtx(), "atr", "ATR निर्यात", rows.length);
            }}
          >
            <Download className="size-3.5" /> निर्यात
          </Button>
        }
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
            { key: "status", label: "स्थिती", translateOptions: false, options: ["प्रलंबित", "प्रगतीपथावर", "पूर्ण"].map((s) => ({ value: s, label: s })) },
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
