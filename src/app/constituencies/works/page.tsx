"use client";
import { useEffect, useMemo, useState } from "react";

import { Download, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable, type Column } from "@/components/en/DataTable";
import { FilterBar } from "@/components/en/FilterBar";
import { KpiCard, PageHeader, StatusBadge } from "@/components/en/primitives";
import { AttachmentUploader, type AttachmentItem } from "@/components/en/AttachmentUploader";
import { downloadCsv, fmtINR, fmtNum, toCsv } from "@/lib/en/format";
import { WORK_STATUSES, WORK_TYPES } from "@/lib/en/constants";
import { apiClient } from "@/lib/axios";

export interface ConstituencyWorkRow {
  id: string;
  constituencyId: string;
  constituencyName: string;
  workOrderNo: string;
  workOrderDetails: string;
  workName: string;
  taluka: string;
  village: string;
  officer: string;
  sanctioned: number;
  spent: number;
  status: string;
  type: string;
  attachments: any[];
}

const emptyForm = {
  constituencyId: "",
  workOrderNo: "",
  workOrderDetails: "",
  workName: "",
  taluka: "",
  village: "",
  officer: "",
  sanctioned: "",
  spent: "",
  status: "प्रस्तावित",
  type: "विकासकामे",
};

export default function WorksPage() {
  const [works, setWorks] = useState<ConstituencyWorkRow[]>([]);
  const [constituencies, setConstituencies] = useState<any[]>([]);
  const [talukas, setTalukas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchWorks = () => {
    setLoading(true);
    Promise.all([
      apiClient.get("/constituencies/works/all"),
      apiClient.get("/constituencies"),
      apiClient.get("/masters"),
    ])
      .then(([worksRes, constRes, mastersRes]) => {
        if (worksRes.data?.success) {
          const mapped: ConstituencyWorkRow[] = (worksRes.data.data || []).map((w: any) => ({
            id: w.id,
            constituencyId: w.constituency_id,
            constituencyName: w.Constituency?.name || "—",
            workOrderNo: w.work_order_no || "—",
            workOrderDetails: w.description || "—",
            workName: w.title || "—",
            taluka: w.taluka || w.Constituency?.region || "—",
            village: w.village || "—",
            officer: w.officer || "—",
            sanctioned: parseFloat(w.budget) || 0,
            spent: parseFloat(w.spent) || 0,
            status:
              w.status === "COMPLETED"
                ? "पूर्ण"
                : w.status === "ONGOING"
                  ? "प्रगतीत"
                  : w.status === "HALTED"
                    ? "स्थगित"
                    : "प्रस्तावित",
            type: w.work_type || "विकासकामे",
            attachments: [],
          }));
          setWorks(mapped);
        }
        if (constRes.data?.success) {
          const cList = constRes.data.data || [];
          setConstituencies(cList);
          setForm((prev) => ({
            ...prev,
            constituencyId: prev.constituencyId || cList[0]?.id || "",
          }));
        }
        if (mastersRes.data?.success) {
          const tList = mastersRes.data.data?.talukas || [];
          setTalukas(tList);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchWorks();
  }, []);

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [files, setFiles] = useState<AttachmentItem[]>([]);

  const filtered = works.filter((w) => {
    const q = search.trim().toLowerCase();
    if (q && !`${w.workOrderNo} ${w.workName} ${w.village} ${w.officer} ${w.taluka}`.toLowerCase().includes(q)) return false;
    if (filters["taluka"] && filters["taluka"] !== "all" && w.taluka !== filters["taluka"]) return false;
    if (filters["status"] && filters["status"] !== "all" && w.status !== filters["status"]) return false;
    if (filters["type"] && filters["type"] !== "all" && w.type !== filters["type"]) return false;
    return true;
  });

  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const sanctioned = filtered.reduce((s, w) => s + w.sanctioned, 0);
  const spent = filtered.reduce((s, w) => s + w.spent, 0);
  const done = filtered.filter((w) => w.status === "पूर्ण").length;

  const talukaOptions = useMemo(() => {
    const fromWorks = works.map((w) => w.taluka).filter((x) => x && x !== "—");
    const fromDb = talukas.map((t) => t.nameMr).filter(Boolean);
    return Array.from(new Set([...fromWorks, ...fromDb]));
  }, [works, talukas]);

  const columns: Column<ConstituencyWorkRow>[] = [
    {
      key: "sr",
      header: "अ.क्र.",
      className: "w-12",
      render: (r) => <span className="text-xs tabular-nums text-muted-foreground">{fmtNum(filtered.indexOf(r) + 1)}</span>,
    },
    {
      key: "workName",
      header: "कामाचे नाव",
      render: (r) => (
        <div className="min-w-48">
          <span className="line-clamp-2 text-xs font-medium">{r.workName}</span>
          <span className="text-[11px] text-muted-foreground">{r.type} · {r.constituencyName}</span>
        </div>
      ),
    },
    { key: "taluka", header: "तालुका / प्रांत", render: (r) => <span className="text-xs">{r.taluka}</span> },
    { key: "village", header: "गाव", render: (r) => <span className="text-xs">{r.village}</span> },
    {
      key: "workOrderNo",
      header: "कार्यादेश क्रमांक",
      render: (r) => <span className="whitespace-nowrap text-xs font-medium text-primary">{r.workOrderNo}</span>,
    },
    {
      key: "details",
      header: "कार्यादेश तपशील",
      render: (r) => (
        <div className="min-w-56 max-w-72">
          <span className="line-clamp-2 text-xs text-muted-foreground">{r.workOrderDetails}</span>
        </div>
      ),
    },
    { key: "officer", header: "अधिकारी", render: (r) => <span className="text-xs">{r.officer}</span> },
    {
      key: "sanctioned",
      header: "मंजूर निधी",
      align: "right",
      render: (r) => <span className="text-xs tabular-nums">{fmtINR(r.sanctioned)}</span>,
    },
    {
      key: "spent",
      header: "आतापर्यंतचा खर्च",
      align: "right",
      render: (r) => (
        <div className="ml-auto w-28">
          <span className="block text-xs tabular-nums">{fmtINR(r.spent)}</span>
          <Progress value={r.sanctioned ? Math.min(100, (r.spent / r.sanctioned) * 100) : 0} className="mt-1 h-1" />
        </div>
      ),
    },
    { key: "status", header: "कामाची स्थिती", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) => (
        <Button
          size="icon"
          variant="ghost"
          className="size-7 text-destructive"
          aria-label="काढा"
          onClick={() => handleDelete(r.id)}
        >
          <Trash2 className="size-3.5" />
        </Button>
      ),
    },
  ];

  const submit = () => {
    if (!form.workName.trim()) {
      toast.error("कामाचे नाव आवश्यक आहे.");
      return;
    }

    const constituencyId = form.constituencyId || constituencies[0]?.id || "auto";
    const payload = {
      title: form.workName.trim(),
      work_order_no: form.workOrderNo.trim() || null,
      description: form.workOrderDetails.trim(),
      taluka: form.taluka.trim() || null,
      village: form.village.trim() || null,
      officer: form.officer.trim() || null,
      work_type: form.type || "विकासकामे",
      budget: Number(form.sanctioned) || 0,
      spent: Number(form.spent) || 0,
      status:
        form.status === "पूर्ण"
          ? "COMPLETED"
          : form.status === "प्रगतीत"
            ? "ONGOING"
            : form.status === "स्थगित"
              ? "HALTED"
              : "PLANNED",
    };

    apiClient
      .post(`/constituencies/${constituencyId}/works`, payload)
      .then((res) => {
        if (res.data?.success) {
          toast.success("कामाची नोंद डेटाबेसमध्ये जतन झाली.");
          setForm({ ...emptyForm, constituencyId: constituencies[0]?.id || "" });
          setFiles([]);
          setOpen(false);
          setPage(1);
          fetchWorks();
        }
      })
      .catch(() => toast.error("काम जतन करताना त्रुटी आली."));
  };

  const handleDelete = (id: string) => {
    apiClient.delete(`/constituencies/works/${id}`).then((res) => {
      if (res.data?.success) {
        toast.success("कामाची नोंद हटवली.");
        fetchWorks();
      }
    });
  };

  return (
    <>
      <PageHeader
        title="मतदारसंघातील कामाचा आढावा"
        subtitle={`एकूण ${fmtNum(works.length)} कामे (PostgreSQL Live)`}
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "मतदारसंघातील कामाचा आढावा" }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => {
                const csv = toCsv(filtered as unknown as Record<string, unknown>[], [
                  { key: "workName", label: "कामाचे नाव" },
                  { key: "taluka", label: "तालुका" },
                  { key: "village", label: "गाव" },
                  { key: "workOrderNo", label: "कार्यादेश क्रमांक" },
                  { key: "workOrderDetails", label: "कार्यादेश तपशील" },
                  { key: "officer", label: "अधिकारी" },
                  { key: "sanctioned", label: "मंजूर निधी" },
                  { key: "spent", label: "खर्च" },
                  { key: "status", label: "स्थिती" },
                  { key: "type", label: "प्रकार" },
                ]);
                downloadCsv(`constituency-works-${Date.now()}.csv`, csv);
              }}
            >
              <Download className="size-3.5" /> निर्यात
            </Button>
            <Button size="sm" className="gap-1" onClick={() => setOpen(true)}>
              <Plus className="size-3.5" /> नवीन काम नोंदवा
            </Button>
          </div>
        }
      />

      <div className="space-y-3 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="एकूण कामे" value={fmtNum(filtered.length)} tone="primary" />
          <KpiCard label="पूर्ण झालेली कामे" value={fmtNum(done)} tone="success" />
          <KpiCard label="मंजूर निधी" value={fmtINR(sanctioned)} />
          <KpiCard label="आतापर्यंतचा खर्च" value={fmtINR(spent)} tone="warning" />
        </div>

        <FilterBar
          search={search}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="कार्यादेश, कामाचे नाव, गाव अथवा अधिकारी शोधा…"
          filters={[
            { key: "taluka", label: "तालुका", translateOptions: false, options: talukaOptions.map((t) => ({ value: t, label: t })) },
            { key: "type", label: "प्रकार", translateOptions: false, options: WORK_TYPES.map((t) => ({ value: t, label: t })) },
            { key: "status", label: "स्थिती", translateOptions: false, options: WORK_STATUSES.map((s) => ({ value: s, label: s })) },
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
          emptyTitle="कामाची नोंद नाही"
          emptyDescription="निवडलेल्या निकषांशी जुळणारे काम आढळले नाही. नवीन काम नोंदवा."
        />
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm">नवीन कामाची नोंदणी</DialogTitle>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-2">
            {constituencies.length > 0 && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">मतदारसंघ</Label>
                <Select value={form.constituencyId} onValueChange={(v) => setForm((f) => ({ ...f, constituencyId: v }))}>
                  <SelectTrigger><SelectValue placeholder="मतदारसंघ निवडा" /></SelectTrigger>
                  <SelectContent>
                    {constituencies.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs">कार्यादेश क्रमांक</Label>
              <Input
                value={form.workOrderNo}
                onChange={(e) => setForm((f) => ({ ...f, workOrderNo: e.target.value }))}
                placeholder="RDD/MAN/2026/1234"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">कामाचे नाव *</Label>
              <Input
                value={form.workName}
                onChange={(e) => setForm((f) => ({ ...f, workName: e.target.value }))}
                placeholder="अंतर्गत रस्ता काँक्रिटीकरण"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">कार्यादेश तपशील</Label>
              <Textarea
                rows={3}
                value={form.workOrderDetails}
                onChange={(e) => setForm((f) => ({ ...f, workOrderDetails: e.target.value }))}
                placeholder="आदेश दिनांक, निधी स्रोत, कालावधी इत्यादी"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">तालुका / प्रांत</Label>
              <Input
                value={form.taluka}
                onChange={(e) => setForm((f) => ({ ...f, taluka: e.target.value }))}
                placeholder="तालुका"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">गाव</Label>
              <Input
                value={form.village}
                onChange={(e) => setForm((f) => ({ ...f, village: e.target.value }))}
                placeholder="गावाचे नाव"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">अधिकारी</Label>
              <Input
                value={form.officer}
                onChange={(e) => setForm((f) => ({ ...f, officer: e.target.value }))}
                placeholder="संबंधित अधिकारी"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">कामाचा प्रकार</Label>
              <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WORK_TYPES.map((t) => (
                    <SelectItem key={t} value={t}><span data-no-translate>{t}</span></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">मंजूर निधी (₹)</Label>
              <Input
                inputMode="numeric"
                value={form.sanctioned}
                onChange={(e) => setForm((f) => ({ ...f, sanctioned: e.target.value }))}
                placeholder="2500000"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">आतापर्यंतचा खर्च (₹)</Label>
              <Input
                inputMode="numeric"
                value={form.spent}
                onChange={(e) => setForm((f) => ({ ...f, spent: e.target.value }))}
                placeholder="1200000"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">कामाची स्थिती</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WORK_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}><span data-no-translate>{s}</span></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <AttachmentUploader
            title="कार्यादेश व संबंधित दस्तऐवज"
            description="कार्यारंभ आदेश, अंदाजपत्रक, छायाचित्रे (JPG/PNG/PDF)"
            value={files}
            onChange={setFiles}
          />

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>रद्द करा</Button>
            <Button size="sm" onClick={submit}>नोंद जतन करा</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
