"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Download, Plus, Trash2 } from "lucide-react";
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
import { downloadCsv, fmtNum, toCsv } from "@/lib/en/format";
import {
  MAN_CONSTITUENCY,
  fmtINR,
  MAN_TALUKAS,
  MAN_VILLAGES,
  WORK_STATUSES,
  WORK_TYPES,
  addWork,
  deleteWork,
  getWorks,
  subscribeWorks,
  type ManTaluka,
  type ManWork,
} from "@/lib/en/man";
import { apiClient } from "@/lib/axios";



const emptyForm = {
  workOrderNo: "",
  workOrderDetails: "",
  workName: "",
  taluka: MAN_TALUKAS[0] as string,
  village: MAN_VILLAGES[MAN_TALUKAS[0]][0]!,
  officer: "",
  sanctioned: "",
  spent: "",
  status: "प्रस्तावित",
  type: "विकासकामे",
};

export default function WorksPage() {
  const [works, setWorks] = useState<ManWork[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchWorks = () => {
    setLoading(true);
    apiClient.get("/constituencies/works/all").then(res => {
      if (res.data?.success) {
        const mapped = res.data.data.map((w: any) => ({
          id: w.id,
          workOrderNo: "—",
          workOrderDetails: w.description || "—",
          workName: w.title || "—",
          taluka: "—",
          village: "—",
          officer: "—",
          sanctioned: parseFloat(w.budget) || 0,
          spent: 0,
          status: w.status === 'COMPLETED' ? 'पूर्ण' : w.status === 'ONGOING' ? 'प्रगतीत' : w.status === 'HALTED' ? 'स्थगित' : 'प्रस्तावित',
          type: "विकासकामे",
          attachments: [],
        }));
        setWorks(mapped);
      }
      setLoading(false);
    }).catch(() => setLoading(false));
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
    if (q && !`${w.workOrderNo} ${w.workName} ${w.village} ${w.officer}`.toLowerCase().includes(q)) return false;
    if (filters['taluka'] && filters['taluka'] !== "all" && w.taluka !== filters['taluka']) return false;
    if (filters['village'] && filters['village'] !== "all" && w.village !== filters['village']) return false;
    if (filters['status'] && filters['status'] !== "all" && w.status !== filters['status']) return false;
    if (filters['type'] && filters['type'] !== "all" && w.type !== filters['type']) return false;
    return true;
  });

  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const sanctioned = filtered.reduce((s, w) => s + w.sanctioned, 0);
  const spent = filtered.reduce((s, w) => s + w.spent, 0);
  const done = filtered.filter((w) => w.status === "पूर्ण").length;

  const villageOptions = MAN_TALUKAS.flatMap((t) => MAN_VILLAGES[t]);

  const columns: Column<ManWork>[] = [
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
          <span className="text-[11px] text-muted-foreground">{r.type}</span>
        </div>
      ),
    },
    { key: "taluka", header: "तालुका", render: (r) => <span className="text-xs">{r.taluka}</span> },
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
          {r.attachments.length > 0 && (
            <span className="text-[11px] text-primary">{fmtNum(r.attachments.length)} संलग्न दस्तऐवज</span>
          )}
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
    if (!form.workOrderNo.trim() || !form.workName.trim()) return;
    
    // Fallback ID if no constituencies exist; in a real app this would be selected.
    const constituencyId = "00000000-0000-0000-0000-000000000000"; 
    
    const payload = {
      title: form.workName.trim(),
      description: form.workOrderDetails.trim(),
      budget: Number(form.sanctioned) || 0,
      status: form.status === 'पूर्ण' ? 'COMPLETED' : form.status === 'प्रगतीत' ? 'ONGOING' : form.status === 'स्थगित' ? 'HALTED' : 'PLANNED',
    };

    apiClient.post(`/constituencies/${constituencyId}/works`, payload).then((res) => {
      if (res.data?.success) {
        setForm({ ...emptyForm });
        setFiles([]);
        setOpen(false);
        setPage(1);
        fetchWorks(); // Refresh the list
      }
    });
  };

  const handleDelete = (id: string) => {
    apiClient.delete(`/constituencies/works/${id}`).then((res) => {
      if (res.data?.success) {
        fetchWorks();
      }
    });
  };

  return (
    <>
      <PageHeader
        title="मतदारसंघातील कामाचा आढावा"
        subtitle={`${MAN_CONSTITUENCY.nameMr} (जि. ${MAN_CONSTITUENCY.districtNameMr}) · ${fmtNum(works.length)} कामे`}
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
                downloadCsv(`man-works-${Date.now()}.csv`, csv);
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
            { key: "taluka", label: "तालुका", translateOptions: false, options: MAN_TALUKAS.map((t) => ({ value: t, label: t })) },
            { key: "village", label: "गाव", translateOptions: false, options: villageOptions.map((v) => ({ value: v, label: v })) },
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
            <DialogTitle className="text-sm">नवीन कामाची नोंदणी — {MAN_CONSTITUENCY.nameMr}</DialogTitle>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">कार्यादेश क्रमांक *</Label>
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
              <Label className="text-xs">तालुका</Label>
              <Select
                value={form.taluka}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, taluka: v, village: MAN_VILLAGES[v as ManTaluka][0]! }))
                }
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MAN_TALUKAS.map((t) => (
                    <SelectItem key={t} value={t}><span data-no-translate>{t}</span></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">गाव</Label>
              <Select value={form.village} onValueChange={(v) => setForm((f) => ({ ...f, village: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MAN_VILLAGES[form.taluka as ManTaluka].map((v) => (
                    <SelectItem key={v} value={v}><span data-no-translate>{v}</span></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">अधिकारी</Label>
              <Input
                value={form.officer}
                onChange={(e) => setForm((f) => ({ ...f, officer: e.target.value }))}
                placeholder="श्री. सु. रा. पाटील (गटविकास अधिकारी)"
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







