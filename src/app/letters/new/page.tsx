"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, Save, Send, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AiBanner, ConfidenceChip, PageHeader, SectionCard } from "@/components/en/primitives";
import { AttachmentUploader, type AttachmentItem } from "@/components/en/AttachmentUploader";
import { detectDuplicates, ocrExtract, suggestClassification, suggestOfficer } from "@/lib/en/ai";
import { dispatchModes, letterSources, PRIORITIES } from "@/lib/en/masters";
import { apiClient } from "@/lib/axios";
import type { Attachment } from "@/lib/en/types";
import { useTranslation } from "@/i18n/i18n";

export default function NewLetter() {
  const router = useRouter();
  const { language, t, translateUi } = useTranslation();
  const isEn = language === "en";
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [m, setM] = useState<{ categories: any[], departments: any[], districts: any[], constituencies: any[] }>({
    categories: [], departments: [], districts: [], constituencies: []
  });
  const [offs, setOffs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    direction: "आवक",
    subject: "",
    senderName: "",
    senderOrg: "",
    source: letterSources[0]!,
    categoryId: "",
    priority: "सामान्य",
    departmentId: "",
    ownerOfficerId: "",
    districtId: "",
    constituencyId: "",
    receivedAt: new Date().toISOString().slice(0, 10),
    slaDays: "7",
    remarks: "",
    dispatchMode: dispatchModes[0]!,
  });
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [ai, setAi] = useState<ReturnType<typeof suggestClassification> | null>(null);
  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    Promise.all([
      apiClient.get("/masters"),
      apiClient.get("/officers")
    ]).then(([mastersRes, officersRes]) => {
      if (mastersRes.data?.success) {
        setM(mastersRes.data.data);
        const md = mastersRes.data.data;
        setForm(f => ({
          ...f,
          categoryId: md.categories?.filter((c: any) => c.type === "letter")[0]?.id ?? "",
          departmentId: md.departments?.[0]?.id ?? "",
          districtId: md.districts?.[0]?.id ?? "",
        }));
      }
      if (officersRes.data?.success) {
        setOffs(officersRes.data.data);
      }
      setLoading(false);
    }).catch(err => {
      console.error("Failed to load masters", err);
      setLoading(false);
    });
  }, []);

  const duplicates = useMemo(
    () => (form.subject.length > 12 ? detectDuplicates(form.subject) : []),
    [form.subject],
  );

  const uploaderItems: AttachmentItem[] = useMemo(
    () =>
      attachments.map((a) => ({
        id: a.id,
        name: a.name,
        size: a.sizeKb * 1024,
        type: a.mime,
        url: a.url || "",
      })),
    [attachments]
  );

  const constituencies = m.constituencies.filter((c) => c.districtId === form.districtId);

  function runAi() {
    if (form.subject.trim().length < 8) {
      toast.error(t("letterNew.toastAiMinLength"));
      return;
    }
    const s = suggestClassification(`${form.subject} ${form.remarks}`, form.subject);
    setAi(s);
    toast.success(t("letterNew.toastAiReady"));
  }

  function applyAi() {
    if (!ai) return;
    const off = suggestOfficer(ai.department.value, form.districtId, form.subject)[0];
    setForm((p) => ({
      ...p,
      categoryId: ai.category.value || p.categoryId,
      departmentId: ai.department.value || p.departmentId,
      priority: ai.priority.value || p.priority,
      slaDays: ai.priority.value === "अत्यंत तातडीचे" ? "3" : ai.priority.value === "तातडीचे" ? "7" : "15",
      ownerOfficerId: off?.value ?? p.ownerOfficerId,
    }));
    toast.success(t("letterNew.toastAiApplied"));
  }

  async function handleFilesSelected(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    let newAttachments: Attachment[] = [];
    try {
      const formData = new FormData();
      files.forEach((f) => formData.append("files", f));
      const res = await apiClient.post("/upload/correspondence", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (res.data?.success && Array.isArray(res.data.data)) {
        newAttachments = res.data.data.map((item: any) => ({
          id: item.id || `att-${Date.now()}-${item.filename}`,
          name: item.originalname || item.name,
          sizeKb: item.sizeKb || Math.max(1, Math.round(item.size / 1024)),
          mime: item.mimetype || item.type || "application/pdf",
          uploadedAt: item.uploadedAt || new Date().toISOString(),
          uploadedBy: isEn ? "Self" : "स्वतः",
          version: 1,
          url: item.url,
        }));
      }
    } catch (err) {
      console.warn("Backend upload failed, falling back to local URL:", err);
    }

    if (newAttachments.length === 0) {
      newAttachments = files.map((file) => ({
        id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        mime: file.type || "application/pdf",
        uploadedAt: new Date().toISOString(),
        uploadedBy: isEn ? "Self" : "स्वतः",
        version: 1,
        url: URL.createObjectURL(file),
      }));
    }

    const first = files[0];
    if (first) {
      const ocr = ocrExtract(first.name);
      const field = (k: string) => ocr.fields.find((f) => f.key === k)?.value ?? "";
      if (!form.senderName) set("senderName", field("senderName"));
      if (!form.subject) set("subject", field("subject"));
    }

    setAttachments((prev) => [...prev, ...newAttachments]);
    toast.success(t("letterNew.toastOcrMulti", { count: files.length }));
  }

  function handleUploaderChange(items: AttachmentItem[]) {
    if (items.length > attachments.length) {
      const newest = items[items.length - 1];
      if (newest) {
        const ocr = ocrExtract(newest.name);
        const field = (k: string) => ocr.fields.find((f) => f.key === k)?.value ?? "";
        if (!form.senderName) set("senderName", field("senderName"));
        if (!form.subject) set("subject", field("subject"));
      }
      toast.success(t("letterNew.toastOcrSingle"));
    }

    setAttachments(
      items.map((it) => ({
        id: it.id,
        name: it.name,
        sizeKb: Math.max(1, Math.round(it.size / 1024)),
        mime: it.type || "application/pdf",
        uploadedAt: new Date().toISOString(),
        uploadedBy: isEn ? "Self" : "स्वतः",
        version: 1,
        url: it.url,
      }))
    );
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  async function submit(publish: boolean) {
    if (!form.subject.trim() || !form.senderName.trim()) {
      toast.error(t("letterNew.toastValidationRequired"));
      return;
    }

    const refNum = `ENK/LET/2026/${Math.floor(1000 + Math.random() * 9000)}`;
    const senderDetails = form.senderOrg.trim() && form.senderOrg.trim() !== "—"
      ? `${form.senderName.trim()} (${form.senderOrg.trim()})`
      : form.senderName.trim();

    const payload = {
      computer_number: refNum,
      reference_number: refNum,
      subject: form.subject.trim(),
      sender_details: senderDetails,
      sender_name: form.senderName.trim(),
      sender_department: form.senderOrg.trim() || "—",
      received_date: new Date(form.receivedAt).toISOString(),
      type: form.direction === "आवक" ? "INWARD" : "OUTWARD",
      priority: form.priority === "अत्यंत तातडीचे" ? "IMMEDIATE" : form.priority === "तातडीचे" ? "URGENT" : "NORMAL",
      status: "PENDING",
      assigned_to: form.ownerOfficerId || null,
      category_id: form.categoryId || null,
      department_id: form.departmentId || null,
      remarks: form.remarks || (attachments.length > 0 ? (isEn ? `Attachments (${attachments.length}): ${attachments.map((a) => a.name).join(", ")}` : `संलग्नके (${attachments.length}): ${attachments.map((a) => a.name).join(", ")}`) : "")
    };

    try {
      const res = await apiClient.post("/correspondence/letters", payload);
      if (typeof window !== "undefined" && res.data?.data?.id) {
        localStorage.setItem(`letter_att_${res.data.data.id}`, JSON.stringify(attachments));
      }
      toast.success(publish ? t("letterNew.toastRegisterSuccess", { ref: res.data?.data?.reference_number || "OK" }) : t("letterNew.toastDraftSuccess"));
      router.push(`/letters/${res.data.data.id}`);
    } catch (error) {
      toast.error(t("letterNew.toastRegisterFailed"));
    }
  }

  if (loading) {
    return <div className="p-10 text-center">{t("letterNew.loadingData")}</div>;
  }

  return (
    <>
      <PageHeader
        title={t("letterNew.title")}
        subtitle={t("letterNew.subtitle")}
        breadcrumbs={[
          { label: t("letterNew.breadcrumbHome"), href: "/dashboard" },
          { label: t("letterNew.breadcrumbLetters"), href: "/letters" },
          { label: t("letterNew.breadcrumbNew") },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1" onClick={() => submit(false)}>
              <Save className="size-3.5" /> {t("letterNew.btnSaveDraft")}
            </Button>
            <Button size="sm" className="gap-1" onClick={() => submit(true)}>
              <Send className="size-3.5" /> {t("letterNew.btnRegister")}
            </Button>
          </>
        }
      />

      <div className="grid gap-4 p-4 sm:p-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <SectionCard title={t("letterNew.secBasicInfo")} description={t("letterNew.secBasicInfoDesc")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("letterNew.fieldDirection")}>
                <Select value={form.direction} onValueChange={(v) => set("direction", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="आवक">{t("letterNew.directionInward")}</SelectItem>
                    <SelectItem value="जावक">{t("letterNew.directionOutward")}</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("letterNew.fieldSource")}>
                <Select value={form.source} onValueChange={(v) => set("source", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {letterSources.map((s) => (
                      <SelectItem key={s} value={s}>
                        <span>{translateUi(s)}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("letterNew.fieldSubject")} full>
                <Textarea
                  value={form.subject}
                  onChange={(e) => set("subject", e.target.value)}
                  rows={2}
                  placeholder={t("letterNew.placeholderSubject")}
                  className="text-sm"
                />
              </Field>
              <Field label={t("letterNew.fieldSenderName")}>
                <Input value={form.senderName} onChange={(e) => set("senderName", e.target.value)} className="h-9 text-sm" />
              </Field>
              <Field label={t("letterNew.fieldSenderOrg")}>
                <Input value={form.senderOrg} onChange={(e) => set("senderOrg", e.target.value)} className="h-9 text-sm" />
              </Field>
              <Field label={t("letterNew.fieldRemarks")} full>
                <Textarea
                  value={form.remarks}
                  onChange={(e) => set("remarks", e.target.value)}
                  rows={3}
                  className="text-sm"
                  placeholder={t("letterNew.placeholderRemarks")}
                />
              </Field>
            </div>
          </SectionCard>

          <SectionCard title={t("letterNew.secClassification")} description={t("letterNew.secClassificationDesc")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("letterNew.fieldCategory")}>
                <Select value={form.categoryId} onValueChange={(v) => set("categoryId", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {m.categories
                      .filter((c) => c.type === "letter")
                      .map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          <span>{isEn ? (c.nameEn || c.nameMr) : c.nameMr}</span>
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("letterNew.fieldPriority")}>
                <Select value={form.priority} onValueChange={(v) => set("priority", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((p: string) => (
                      <SelectItem key={p} value={p}>
                        <span>{translateUi(p)}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("letterNew.fieldDepartment")}>
                <Select value={form.departmentId} onValueChange={(v) => set("departmentId", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {m.departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        <span>{isEn ? (d.nameEn || d.nameMr) : d.nameMr}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("letterNew.fieldOfficer")}>
                <Select value={form.ownerOfficerId} onValueChange={(v) => set("ownerOfficerId", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder={t("letterNew.selectPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {offs.slice(0, 40).map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        <span>
                          {isEn
                            ? `${o.name || o.nameMr} — ${o.designationEn || o.designationMr}`
                            : `${o.nameMr || o.name} — ${o.designationMr || o.designation}`}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("letterNew.fieldDistrict")}>
                <Select
                  value={form.districtId}
                  onValueChange={(v) => {
                    set("districtId", v);
                    set("constituencyId", "");
                  }}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {m.districts.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        <span>{isEn ? (d.nameEn || d.nameMr) : d.nameMr}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("letterNew.fieldConstituency")}>
                <Select value={form.constituencyId} onValueChange={(v) => set("constituencyId", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder={t("letterNew.selectPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {constituencies.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <span>{isEn ? (c.nameEn || c.nameMr) : c.nameMr}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("letterNew.fieldReceivedDate")}>
                <Input
                  type="date"
                  value={form.receivedAt}
                  onChange={(e) => set("receivedAt", e.target.value)}
                  className="h-9 text-sm"
                />
              </Field>
              <Field label={t("letterNew.fieldSlaDays")}>
                <Input
                  type="number"
                  min={1}
                  value={form.slaDays}
                  onChange={(e) => set("slaDays", e.target.value)}
                  className="h-9 text-sm"
                />
              </Field>
              {form.direction === "जावक" && (
                <Field label={t("letterNew.fieldDispatchMode")}>
                  <Select value={form.dispatchMode} onValueChange={(v) => set("dispatchMode", v)}>
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {dispatchModes.map((d) => (
                        <SelectItem key={d} value={d}>
                          <span>{translateUi(d)}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
            </div>
          </SectionCard>
          <AttachmentUploader
            title={t("letterNew.secDocuments")}
            description={t("letterNew.secDocumentsDesc")}
            value={uploaderItems}
            onChange={handleUploaderChange}
          />
        </div>

        {/* <div className="space-y-4">
          <SectionCard
            title={t("letterNew.secAi")}
            description={t("letterNew.secAiDesc")}
            actions={
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={runAi}>
                <Sparkles className="size-3" /> {t("letterNew.btnAnalyze")}
              </Button>
            }
          >
            <AiBanner />
            {ai ? (
              <div className="mt-3 space-y-2 text-xs">
                <AiRow label={t("letterNew.aiCategory")} value={ai.category.label} conf={ai.category.confidence} />
                <AiRow label={t("letterNew.aiDepartment")} value={ai.department.label} conf={ai.department.confidence} />
                <AiRow label={t("letterNew.aiPriority")} value={ai.priority.label} conf={ai.priority.confidence} />
                <Button size="sm" className="mt-1 w-full" onClick={applyAi}>
                  {t("letterNew.btnApplyAi")}
                </Button>
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">
                {t("letterNew.aiPrompt")}
              </p>
            )}
          </SectionCard>

          {duplicates.length > 0 && (
            <SectionCard title={t("letterNew.secDuplicates")} description={t("letterNew.secDuplicatesDesc")}>
              <ul className="space-y-2">
                {duplicates.map((d) => (
                  <li key={d.id} className="rounded-md border border-border p-2">
                    <p className="text-xs font-medium text-primary">{d.reference}</p>
                    <p className="line-clamp-2 text-[11px] text-muted-foreground">{d.subject}</p>
                    <Badge variant="outline" className="mt-1 text-[10px]">
                      {t("letterNew.similarity")} {Math.round(d.similarity * 100)}%
                    </Badge>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          <SectionCard
            title={t("letterNew.secAttachments")}
            description={t("letterNew.secAttachmentsDesc")}
            actions={
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => fileInputRef.current?.click()}>
                <Upload className="size-3" /> {t("letterNew.btnUpload")}
              </Button>
            }
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleFilesSelected(e.target.files);
                e.target.value = "";
              }}
            />
            {attachments.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border p-4 text-center transition-colors hover:border-primary hover:bg-muted/40"
              >
                <Upload className="size-4 text-muted-foreground" />
                <span className="text-xs font-medium">{t("letterNew.uploadPrompt")}</span>
                <span className="text-[10px] text-muted-foreground">{t("letterNew.uploadHint")}</span>
              </button>
            ) : (
              <ul className="space-y-2">
                {attachments.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-2 py-1.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <Paperclip className="size-3.5 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <span className="block truncate text-xs">{a.name}</span>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-muted-foreground">{a.sizeKb} KB</span>
                          <span className="rounded bg-primary/10 px-1 py-0.5 text-[9px] font-medium text-primary">OCR</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {a.url && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-1.5 text-[11px]"
                          onClick={() => window.open(a.url, "_blank")}
                        >
                          {t("letterNew.btnView")}
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-6 text-destructive hover:bg-destructive/10"
                        onClick={() => removeAttachment(a.id)}
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div> */}
      </div>
    </>
  );
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? "sm:col-span-2" : undefined}>
      <Label className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function AiRow({ label, value, conf }: { label: string; value: string; conf: number }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-border px-2 py-1.5">
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p className="truncate text-xs font-medium">{value}</p>
      </div>
      <ConfidenceChip value={conf} />
    </div>
  );
}
