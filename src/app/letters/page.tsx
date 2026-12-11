"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Plus, Search, Clock, History, AlertCircle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, type Column } from "@/components/en/DataTable";
import { FilterBar } from "@/components/en/FilterBar";
import { KpiCard, PageHeader, StatusBadge } from "@/components/en/primitives";
import { LetterJourneyStepper } from "@/components/en/LetterJourneyStepper";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { downloadCsv, fmtDate, fmtDateTime, fmtNum, toCsv } from "@/lib/en/format";
import { logExport } from "@/lib/en/services";
import { auditCtx } from "@/lib/en/auth";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";

const SCOPES = [
  { value: "all", key: "letters.all" },
  { value: "inbox", key: "letters.inbox" },
  { value: "outbox", key: "letters.outbox" },
  { value: "pending", key: "letters.pending" },
  { value: "drafts", key: "letters.drafts" },
] as const;

function getAgeBucketInfo(days: number, lang: "mr" | "en" = "mr") {
  const isEn = lang === "en";
  if (days <= 3) return { key: '0-3', label: isEn ? '0-3 days' : '०-३ दिवस', tone: 'emerald', bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' };
  if (days <= 7) return { key: '4-7', label: isEn ? '4-7 days' : '४-७ दिवस', tone: 'sky', bg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20' };
  if (days <= 15) return { key: '8-15', label: isEn ? '8-15 days' : '८-१५ दिवस', tone: 'amber', bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' };
  return { key: '15+', label: isEn ? '15+ days' : '१५+ दिवस', tone: 'rose', bg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' };
}

export default function LettersList() {
  const router = useRouter();
  const { language, t } = useTranslation();

  const [m, setM] = useState<{ departments: any[]; districts: any[]; primaryCategories?: any[] }>({
    departments: [],
    districts: [],
    primaryCategories: [],
  });
  const [kpi, setKpi] = useState({ total: 0, pending: 0, overdue: 0, received: 0, outgoing: 0 });
  const [data, setData] = useState<{ rows: any[]; total: number }>({ rows: [], total: 0 });

  const [scope, setScope] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sortBy, setSortBy] = useState("receivedAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [loading, setLoading] = useState(true);

  // Computer Number Tracker state
  const [trackerInput, setTrackerInput] = useState("");
  const [trackedLetter, setTrackedLetter] = useState<any | null>(null);
  const [trackedJourney, setTrackedJourney] = useState<any | null>(null);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackerError, setTrackerError] = useState("");

  // Check URL params on initial mount for ageing filter
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const ageingParam = params.get("ageing");
      const searchParam = params.get("search");
      if (ageingParam) {
        setFilters((prev) => ({ ...prev, ageing: ageingParam }));
      }
      if (searchParam) {
        setSearch(searchParam);
      }
    }
  }, []);

  useEffect(() => {
    // Initial fetch for Masters and KPIs
    apiClient.get("/masters").then(res => {
      if (res.data?.success) setM(res.data.data);
    });
    apiClient.get("/correspondence/dashboard").then(res => {
      if (res.data?.success && res.data.data?.kpi) setKpi(res.data.data.kpi);
    });
  }, []);

  useEffect(() => {
    setLoading(true);

    // Convert scope into status/type filters for backend
    let typeParam = "";
    if (scope === "inbox") typeParam = "INWARD";
    if (scope === "outbox") typeParam = "OUTWARD";

    const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v && v !== "all"));
    apiClient.get("/correspondence/letters", { params: { scope, type: typeParam, search, page, pageSize: pageSize || 15, sortBy, sortDir, ...active } })
      .then((res) => {
        if (res.data?.success) {
          const rawRows = res.data.data.rows || res.data.data;
          const mappedRows = rawRows.map((l: any) => {
            const compNo = l.computer_number || l.reference_number || "—";
            const letterDate = l.received_date ? new Date(l.received_date) : (l.createdAt ? new Date(l.createdAt) : new Date());
            const ageDays = l.aging_days ?? Math.max(0, Math.floor((Date.now() - letterDate.getTime()) / (1000 * 60 * 60 * 24)));
            const isClosed = l.status === 'Closed' || l.status === 'RESOLVED' || l.status === 'DISPATCHED' || l.status === 'बंद' || l.status === 'निकाली';
            const displayStatus = isClosed ? 'Closed' : 'Active';
            const statusColor = l.status_color || (isClosed ? 'Green' : 'Yellow');

            return {
              id: l.id,
              computer_number: compNo,
              reference: compNo,
              subject: l.subject || "—",
              sender_name: l.sender_name || "—",
              sender_mobile: l.sender_mobile && l.sender_mobile !== "—" ? l.sender_mobile : (language === "en" ? "Not Available" : "उपलब्ध नाही"),
              sender_email: l.sender_email && l.sender_email !== "—" ? l.sender_email : (language === "en" ? "Not Available" : "उपलब्ध नाही"),
              sender_address: l.sender_address || "",
              sent_to_name: l.sent_to_name || "—",
              sent_to_department: l.sent_to_department || "",
              current_file_number: l.current_file_number || "—",
              currently_with_name: l.currently_with_name || "—",
              currently_with_department: l.currently_with_department || "",
              action_taken_by_department: l.action_taken_by_department || "—",
              primary_category_id: l.primary_category_id || "",
              primary_category: l.primary_category || "",
              subcategory: l.subcategory || "",
              matched_keywords: l.matched_keywords || "",
              remarks: l.remarks || "",
              status: displayStatus,
              status_color: statusColor,
              rawStatus: l.status,
              receivedAt: l.received_date || l.createdAt,
              last_upload_date: l.last_upload_date,
              last_updated_timestamp: l.last_updated_timestamp || l.updatedAt,
              ageDays,
            };
          });
          setData({ rows: mappedRows, total: res.data.data.total ?? mappedRows.length });
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [scope, search, filters, page, pageSize, sortBy, sortDir, language]);

  const handleTrackComputerNo = async (numToTrack?: string) => {
    const compNo = String(numToTrack || trackerInput).trim();
    if (!compNo) return;
    setTrackingLoading(true);
    setTrackerError("");
    setTrackerOpen(true);
    try {
      const [resTrack, resJourney] = await Promise.allSettled([
        apiClient.get(`/correspondence/track/${encodeURIComponent(compNo)}`),
        apiClient.get(`/correspondence/letters/${encodeURIComponent(compNo)}/journey`),
      ]);

      if (resTrack.status === "fulfilled" && resTrack.value.data?.success && resTrack.value.data.data) {
        setTrackedLetter(resTrack.value.data.data);
      } else {
        setTrackerError(
          language === "en"
            ? `Computer Number "${compNo}" not found.`
            : `Computer Number "${compNo}" सापडला नाही.`
        );
        setTrackedLetter(null);
      }

      if (resJourney.status === "fulfilled" && resJourney.value.data?.success && resJourney.value.data.data) {
        setTrackedJourney(resJourney.value.data.data);
      } else {
        setTrackedJourney(null);
      }
    } catch {
      setTrackerError(
        language === "en"
          ? `Computer Number "${compNo}" not found.`
          : `Computer Number "${compNo}" सापडला नाही.`
      );
      setTrackedLetter(null);
      setTrackedJourney(null);
    } finally {
      setTrackingLoading(false);
    }
  };

  const selectedPrimaryObj = useMemo(
    () => (m.primaryCategories || []).find((pc: any) => pc.id === filters.primaryCategory),
    [m.primaryCategories, filters.primaryCategory],
  );

  const filterDefs = useMemo(
    () => [
      {
        key: "primaryCategory",
        label: language === "en" ? "Primary Category" : "मुख्य वर्गवारी",
        translateOptions: false,
        options: [
          { value: "all", label: language === "en" ? "All Categories" : "सर्व वर्गवारी" },
          ...(m.primaryCategories || []).map((pc: any) => ({
            value: pc.id,
            label: `${pc.id} · ${pc.name}`,
          })),
          { value: "UNCLASSIFIED", label: language === "en" ? "Unclassified" : "अवर्गीकृत" },
        ],
      },
      ...(selectedPrimaryObj?.subcategories?.length
        ? [
            {
              key: "subcategory",
              label: language === "en" ? "Subcategory" : "उपवर्गवारी",
              translateOptions: false,
              options: [
                { value: "all", label: language === "en" ? "All Subcategories" : "सर्व उपवर्गवारी" },
                ...selectedPrimaryObj.subcategories.map((sc: any) => ({
                  value: sc.name,
                  label: sc.name,
                })),
              ],
            },
          ]
        : []),
      {
        key: "ageing",
        label: language === "en" ? "Ageing" : "वयोमान (Ageing)",
        translateOptions: false,
        options: [
          { value: "all", label: language === "en" ? "All Age Groups" : "सर्व वयोगट" },
          { value: "0-3", label: language === "en" ? "0 – 3 days" : "० – ३ दिवस (0-3 days)" },
          { value: "4-7", label: language === "en" ? "4 – 7 days" : "४ – ७ दिवस (4-7 days)" },
          { value: "8-15", label: language === "en" ? "8 – 15 days" : "८ – १५ दिवस (8-15 days)" },
          { value: "15+", label: language === "en" ? "15+ days" : "१५+ दिवस (15+ days)" },
        ],
      },
      {
        key: "status",
        label: language === "en" ? "Status" : "स्थिती",
        translateOptions: false,
        options: [
          { value: "all", label: language === "en" ? "All Status" : "सर्व स्थिती" },
          { value: "active", label: language === "en" ? "Active (Yellow)" : "सक्रिय (पिवळा)" },
          { value: "closed", label: language === "en" ? "Closed (Green)" : "बंद / निकाली (हिरवा)" },
        ],
      },
    ],
    [language, m.primaryCategories, selectedPrimaryObj],
  );

  const columns: Column<any>[] = [
    {
      key: "computer_number",
      header: "Computer No.",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span data-no-translate className="font-mono text-xs font-semibold text-primary">{r.computer_number}</span>
            <button
              type="button"
              title={language === "en" ? "Track status of this Computer No." : "या Computer No. ची अद्ययावत स्थिती ट्रॅक करा"}
              onClick={(e) => {
                e.stopPropagation();
                setTrackerInput(r.computer_number);
                handleTrackComputerNo(r.computer_number);
              }}
              className="inline-flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
            >
              <Search className="size-3" />
            </button>
          </div>
          {r.current_file_number && r.current_file_number !== "—" && (
            <span data-no-translate className="block text-[11px] text-muted-foreground font-mono truncate max-w-44">
              {r.current_file_number}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "subject",
      header: t("letters.colSubject"),
      className: "max-w-72",
      render: (r) => (
        <div className="min-w-0 space-y-1">
          <span data-no-translate className="line-clamp-2 text-xs font-medium leading-relaxed">{r.subject}</span>
          {(r.primary_category || r.subcategory) && (
            <div className="flex flex-wrap items-center gap-1">
              {r.primary_category && (
                <Badge data-no-translate variant="outline" className="text-[10px] py-0 px-1.5 font-normal text-primary border-primary/25">
                  {r.primary_category_id ? `${r.primary_category_id} · ` : ""}{r.primary_category}
                </Badge>
              )}
              {r.subcategory && (
                <Badge data-no-translate variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">
                  {r.subcategory}
                </Badge>
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "sender_name",
      header: t("letters.colSender"),
      className: "max-w-64",
      render: (r) => (
        <div className="min-w-0 text-xs">
          <span data-no-translate className="line-clamp-2 font-medium">{r.sender_name}</span>
          {r.sender_address && (
            <span data-no-translate className="block text-[11px] text-muted-foreground truncate">
              {r.sender_address}
            </span>
          )}
          {r.sender_mobile && (
            <span className="block text-[11px] text-muted-foreground">
              {language === "en" ? "Mob:" : "मो:"}{" "}
              <span data-no-translate className="font-mono">{r.sender_mobile}</span>
            </span>
          )}
        </div>
      ),
    },
    {
      key: "currently_with_name",
      header: t("letters.colCurrentlyWith"),
      className: "max-w-60",
      render: (r) => (
        <div className="min-w-0 text-xs">
          <span data-no-translate className="line-clamp-2 font-medium">{r.currently_with_name}</span>
          {r.currently_with_department && (
            <span data-no-translate className="block text-[11px] text-muted-foreground truncate">
              {r.currently_with_department}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "action_taken_by_department",
      header: t("letters.colActionTaken"),
      className: "max-w-56",
      render: (r) => (
        <div className="min-w-0 text-xs">
          <span data-no-translate className="line-clamp-2 text-muted-foreground">{r.action_taken_by_department}</span>
        </div>
      ),
    },
    {
      key: "ageDays",
      header: t("letters.colAgeing"),
      sortable: true,
      render: (r) => {
        const isClosed = ["निकाली", "बंद", "RESOLVED", "DISPATCHED"].includes(r.rawStatus);
        if (isClosed) {
          return <span className="text-xs text-muted-foreground">{language === "en" ? "Closed" : "निकाली"}</span>;
        }
        const bucket = getAgeBucketInfo(r.ageDays, language);
        return (
          <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${bucket.bg}`}>
            <Clock className="size-3" />
            <span data-no-translate className="font-bold tabular-nums">{r.ageDays} d</span>
            <span>({bucket.label})</span>
          </span>
        );
      },
    },
    {
      key: "status",
      header: t("letters.colStatus"),
      sortable: true,
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "receivedAt",
      header: t("letters.colReceivedDate"),
      sortable: true,
      align: "right",
      render: (r) => <span className="text-xs tabular-nums">{fmtDate(r.receivedAt)}</span>,
    },
  ];

  function exportCsv() {
    const csv = toCsv(
      data.rows as unknown as Record<string, unknown>[],
      [
        { key: "computer_number", label: "Computer No." },
        { key: "subject", label: language === "en" ? "Subject" : "विषय" },
        { key: "sender_name", label: language === "en" ? "Sender Name" : "प्रेषक नाव" },
        { key: "sender_mobile", label: language === "en" ? "Mobile" : "मोबाईल" },
        { key: "sender_address", label: language === "en" ? "Address" : "पत्ता" },
        { key: "sent_to_name", label: language === "en" ? "Sent To Name" : "पाठवले (नाव)" },
        { key: "sent_to_department", label: language === "en" ? "Sent To Department" : "पाठवले (विभाग)" },
        { key: "current_file_number", label: language === "en" ? "File Number" : "फाइल क्रमांक" },
        { key: "currently_with_name", label: language === "en" ? "Currently With Name" : "सध्या कोणाकडे (नाव)" },
        { key: "currently_with_department", label: language === "en" ? "Currently With Department" : "सध्या कोणाकडे (विभाग)" },
        { key: "action_taken_by_department", label: language === "en" ? "Action Taken" : "कार्यालयीन कार्यवाही" },
        { key: "primary_category_id", label: "Primary Category ID" },
        { key: "primary_category", label: language === "en" ? "Primary Category" : "मुख्य वर्गवारी" },
        { key: "subcategory", label: language === "en" ? "Subcategory" : "उपवर्गवारी" },
        { key: "matched_keywords", label: language === "en" ? "Matched Keywords" : "जुळलेले कीवर्ड" },
        { key: "status", label: language === "en" ? "Status" : "स्थिती" },
        { key: "status_color", label: language === "en" ? "Status Color" : "स्थिती रंग" },
        { key: "ageDays", label: language === "en" ? "Ageing Days" : "वयोमान (दिवस)" },
        { key: "last_upload_date", label: language === "en" ? "Last Upload Date" : "शेवटची अपलोड तारीख" },
        { key: "last_updated_timestamp", label: language === "en" ? "Last Updated" : "शेवटचे अद्यतन" },
        { key: "remarks", label: language === "en" ? "Remarks" : "शेरा" },
        { key: "receivedAt", label: language === "en" ? "Received Date" : "प्राप्ती दिनांक" },
      ],
    );
    downloadCsv(`letters-${Date.now()}.csv`, csv);
    logExport(auditCtx(), "letters", language === "en" ? "Export Letter List" : "पत्र यादी निर्यात", data.rows.length);
  }

  return (
    <>
      <PageHeader
        title={t("letters.title")}
        subtitle={
          language === "en"
            ? `Total ${fmtNum(kpi.total)} letters · ${fmtNum(kpi.pending)} pending · ${fmtNum(kpi.overdue)} overdue`
            : `एकूण ${fmtNum(kpi.total)} पत्रे · ${fmtNum(kpi.pending)} प्रलंबित · ${fmtNum(kpi.overdue)} मुदतबाह्य`
        }
        breadcrumbs={[
          { label: t("letters.home"), href: "/dashboard" },
          { label: t("letters.correspondence") },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1" onClick={exportCsv}>
              <Download className="size-3.5" /> {t("letters.export")}
            </Button>
            <Button size="sm" className="gap-1" asChild>
              <Link href="/letters/new">
                <Plus className="size-3.5" /> {t("letters.newLetter")}
              </Link>
            </Button>
          </>
        }
      />

      <div className="space-y-3 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label={t("letters.inwardLetters")} value={kpi.received} tone="primary" />
          <KpiCard label={t("letters.outwardLetters")} value={kpi.outgoing} />
          <KpiCard label={t("letters.pending")} value={kpi.pending} tone="warning" />
          <KpiCard label={t("letters.overdue")} value={kpi.overdue} tone="danger" />
        </div>

        {/* Computer Number Status Tracker Banner */}
        <div className="rounded-xl border border-primary/20 bg-gradient-to-r from-primary/5 via-primary/[0.02] to-transparent p-3.5 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Search className="size-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">
                  {t("letters.trackerTitle")}
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("letters.trackerSubtitle")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Input
                data-no-translate
                value={trackerInput}
                onChange={(e) => setTrackerInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleTrackComputerNo()}
                placeholder={t("letters.trackerPlaceholder")}
                className="h-8 w-52 text-xs font-mono"
              />
              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={() => handleTrackComputerNo()}
                disabled={trackingLoading || !trackerInput.trim()}
              >
                {trackingLoading ? <Clock className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
                {t("letters.track")}
              </Button>
            </div>
          </div>
        </div>

        <Tabs
          value={scope}
          onValueChange={(v) => {
            setScope(v);
            setPage(1);
          }}
        >
          <TabsList className="h-8">
            {SCOPES.map((s) => (
              <TabsTrigger key={s.value} value={s.value} className="text-xs">
                {t(s.key)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <FilterBar
          search={search}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder={t("letters.searchPlaceholder")}
          filters={filterDefs}
          values={filters}
          onChange={(k, v) => {
            setFilters((p) => ({
              ...p,
              [k]: v,
              ...(k === "primaryCategory" ? { subcategory: "all" } : {}),
            }));
            setPage(1);
          }}
          onReset={() => {
            setFilters({});
            setSearch("");
            setPage(1);
          }}
        />

        <DataTable
          columns={columns}
          rowKey={(r) => r.id}
          rows={data.rows}
          total={data.total}
          page={page}
          pageSize={pageSize}
          loading={loading}
          sortBy={sortBy}
          sortDir={sortDir}
          dense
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
          onRowClick={(r) => router.push(`/letters/${r.id}`)}
          emptyAction={
            <Button size="sm" asChild>
              <Link href="/letters/new">{t("letters.registerNewLetter")}</Link>
            </Button>
          }
        />
      </div>

      {/* Computer Number Tracker Modal */}
      <Dialog open={trackerOpen} onOpenChange={setTrackerOpen}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between text-base">
              <span>
                Computer No.{" "}
                <span data-no-translate className="font-mono">
                  {trackedLetter?.computer_number || trackedLetter?.reference_number || trackerInput}
                </span>
              </span>
              {trackedLetter && (
                <StatusBadge status={trackedLetter.status === 'Closed' || trackedLetter.status === 'RESOLVED' || trackedLetter.status === 'DISPATCHED' ? 'Closed' : 'Active'} />
              )}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {t("letters.trackerHistory")}
            </DialogDescription>
          </DialogHeader>

          {trackerError && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              <span data-no-translate>{trackerError}</span>
            </div>
          )}

          {trackedLetter && (
            <div className="space-y-4 text-xs">
              {/* Ageing highlight */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex items-center gap-2">
                  <Clock className="size-4 text-primary" />
                  <div>
                    <span className="text-[11px] text-muted-foreground block">
                      {t("letters.totalAgeing")}
                    </span>
                    <span className="font-semibold">
                      <span data-no-translate>{trackedLetter.aging_days ?? trackedLetter.ageDays ?? 0}</span> {t("letters.days")}
                    </span>
                  </div>
                </div>
                <div>
                  {(() => {
                    const days = trackedLetter.aging_days ?? trackedLetter.ageDays ?? 0;
                    const b = getAgeBucketInfo(days, language);
                    return (
                      <Badge className={b.bg}>
                        {b.label}
                      </Badge>
                    );
                  })()}
                </div>
              </div>

              {/* Subject & Details */}
              <div className="space-y-2 rounded-lg border border-border p-3">
                <div>
                  <span className="text-[11px] font-medium text-muted-foreground">{language === "en" ? "Subject:" : "विषय:"}</span>
                  <p data-no-translate className="mt-0.5 font-medium">{trackedLetter.subject}</p>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60">
                  <div>
                    <span className="text-[11px] text-muted-foreground">{language === "en" ? "Sender Name:" : "प्रेषक नाव:"}</span>
                    <p data-no-translate className="font-medium">{trackedLetter.sender_name || '—'}</p>
                    <span className="text-[11px] text-muted-foreground mt-1 block">{language === "en" ? "Sender Address:" : "प्रेषक पत्ता:"}</span>
                    <p data-no-translate className="text-[11px] text-muted-foreground">{trackedLetter.sender_address || '—'}</p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {language === "en" ? "Sender Mobile Number:" : "मोबाईल क्रमांक:"}{" "}
                      <span data-no-translate className="font-mono">
                        {trackedLetter.sender_mobile && trackedLetter.sender_mobile !== "—"
                          ? trackedLetter.sender_mobile
                          : (language === "en" ? "Not Available" : "उपलब्ध नाही")}
                      </span>
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {language === "en" ? "Sender Email:" : "ईमेल:"}{" "}
                      <span data-no-translate className="font-mono">
                        {trackedLetter.sender_email && trackedLetter.sender_email !== "—"
                          ? trackedLetter.sender_email
                          : (language === "en" ? "Not Available" : "उपलब्ध नाही")}
                      </span>
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground">{language === "en" ? "Received Date:" : "प्राप्ती दिनांक:"}</span>
                    <p className="font-medium">{fmtDate(trackedLetter.received_date || trackedLetter.createdAt)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60">
                  <div>
                    <span className="text-[11px] text-muted-foreground">{language === "en" ? "Currently With Name:" : "सध्या कोणाकडे (नाव):"}</span>
                    <p data-no-translate className="font-medium">{trackedLetter.currently_with_name || '—'}</p>
                    <span className="text-[11px] text-muted-foreground mt-1 block">{language === "en" ? "Currently With Department:" : "सध्या कोणाकडे (विभाग):"}</span>
                    <p data-no-translate className="text-[11px] text-muted-foreground font-medium">{trackedLetter.currently_with_department || '—'}</p>
                    {trackedLetter.current_file_number && (
                      <p className="text-[11px] text-muted-foreground font-mono mt-1">
                        {language === "en" ? "File No.:" : "फाइल क्र:"}{" "}
                        <span data-no-translate>{trackedLetter.current_file_number}</span>
                      </p>
                    )}
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground">{language === "en" ? "Action Taken:" : "विभागाने घेतलेली कृती (Action Taken):"}</span>
                    <p data-no-translate className="font-medium">{trackedLetter.action_taken_by_department || '—'}</p>
                  </div>
                </div>
                {(trackedLetter.sent_to_name || trackedLetter.sent_to_department) && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60">
                    <div>
                      <span className="text-[11px] text-muted-foreground">{language === "en" ? "Sent To Name:" : "पाठवले (नाव):"}</span>
                      <p data-no-translate className="font-medium">{trackedLetter.sent_to_name || '—'}</p>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground">{language === "en" ? "Sent To Department:" : "पाठवले (विभाग):"}</span>
                      <p data-no-translate className="font-medium">{trackedLetter.sent_to_department || '—'}</p>
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60">
                  <div>
                    <span className="text-[11px] text-muted-foreground">{language === "en" ? "Last Upload Date:" : "शेवटची अपलोड तारीख:"}</span>
                    <p className="font-medium">{trackedLetter.last_upload_date ? fmtDate(trackedLetter.last_upload_date) : "—"}</p>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground">{language === "en" ? "Last Updated:" : "शेवटचे अद्यतन:"}</span>
                    <p className="font-medium">{trackedLetter.last_updated_timestamp || trackedLetter.updatedAt ? fmtDateTime(trackedLetter.last_updated_timestamp || trackedLetter.updatedAt) : "—"}</p>
                  </div>
                </div>
                {(trackedLetter.primary_category || trackedLetter.subcategory) && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60">
                    <div>
                      <span className="text-[11px] text-muted-foreground">{language === "en" ? "Primary Category:" : "मुख्य वर्गवारी:"}</span>
                      <p data-no-translate className="font-medium">
                        {trackedLetter.primary_category_id ? `${trackedLetter.primary_category_id} · ` : ""}
                        {trackedLetter.primary_category || "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground">{language === "en" ? "Subcategory:" : "उपवर्गवारी:"}</span>
                      <p data-no-translate className="font-medium">{trackedLetter.subcategory || "—"}</p>
                      {trackedLetter.matched_keywords && (
                        <span className="text-[10px] text-muted-foreground block mt-0.5">
                          {language === "en" ? "Keywords:" : "कीवर्ड:"} {trackedLetter.matched_keywords}
                        </span>
                      )}
                    </div>
                  </div>
                )}
                {trackedLetter.remarks && (
                  <div className="pt-2 border-t border-border/60">
                    <span className="text-[11px] text-muted-foreground">{language === "en" ? "Remarks:" : "शेरा (Remarks):"}</span>
                    <p data-no-translate className="text-muted-foreground">{trackedLetter.remarks}</p>
                  </div>
                )}
              </div>

              {/* Spec §14: Letter Journey Lifecycle Stepper */}
              {trackedJourney?.journey && trackedJourney.journey.length > 0 && (
                <div className="rounded-lg border border-border p-3">
                  <LetterJourneyStepper
                    journey={trackedJourney.journey}
                    isCompleted={trackedJourney.isCompleted}
                    statusColor={trackedLetter.status_color || (trackedJourney.isCompleted ? "Green" : "Yellow")}
                    compact
                  />
                </div>
              )}

              {/* Movement & Daily Upload Log */}
              <div>
                <h4 className="flex items-center gap-1.5 font-semibold text-xs mb-2">
                  <History className="size-3.5 text-primary" />
                  {language === "en"
                    ? `Daily Updates & Movement Log (${trackedLetter.Movements?.length || 0})`
                    : `दैनिक अद्यतन व हालचाल नोंद (${trackedLetter.Movements?.length || 0})`}
                </h4>
                {trackedLetter.Movements && trackedLetter.Movements.length > 0 ? (
                  <ol className="relative border-l border-border/70 ml-2 space-y-3">
                    {trackedLetter.Movements.map((mv: any) => (
                      <li key={mv.id} className="ml-4">
                        <div className="absolute -left-1.5 mt-1 size-3 rounded-full border border-background bg-primary" />
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-foreground">
                            <span data-no-translate>{mv.field}</span> {language === "en" ? "change" : "बदल"}
                          </span>
                          <span className="text-[10px] text-muted-foreground">{new Date(mv.createdAt || mv.at).toLocaleString(language === "en" ? "en-IN" : "mr-IN")}</span>
                        </div>
                        <p className="text-muted-foreground mt-0.5">
                          <span data-no-translate>{mv.previousValue || '—'}</span>{" "}
                          <span className="text-primary font-bold">→</span>{" "}
                          <span data-no-translate>{mv.newValue || '—'}</span>
                        </p>
                        {mv.uploadId && (
                          <span className="text-[10px] text-muted-foreground">
                            {language === "en" ? "Batch:" : "बॅच:"} <span data-no-translate className="font-mono">{mv.uploadId}</span>
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-muted-foreground text-[11px] italic">
                    {t("letters.noMovement")}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button size="sm" variant="outline" onClick={() => setTrackerOpen(false)}>
                  {t("letters.close")}
                </Button>
                <Button size="sm" onClick={() => router.push(`/letters/${trackedLetter.id}`)}>
                  {t("letters.viewFullDetails")} <ArrowRight className="size-3 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
