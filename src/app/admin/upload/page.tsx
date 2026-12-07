"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleAlert,
  Download,
  FileSpreadsheet,
  History,
  Info,
  Loader2,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader, SectionCard } from "@/components/en/primitives";
import {
  MAX_FILE_BYTES,
  SOURCE_COLUMNS,
  errorReportCsv,
} from "@/lib/en/upload";
import type { PreviewRow, ValidationResult } from "@/lib/en/upload-types";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";

type Stage =
  | "idle"
  | "uploading"
  | "reading"
  | "detecting"
  | "normalizing"
  | "validating"
  | "ready"
  | "committing"
  | "completed"
  | "failed";

function getStageLabel(stage: Stage, t: (k: string) => string): string {
  switch (stage) {
    case "idle": return t("upload.stageIdle");
    case "uploading": return t("upload.stageUploading");
    case "reading": return t("upload.stageReading");
    case "detecting": return t("upload.stageDetecting");
    case "normalizing": return t("upload.stageNormalizing");
    case "validating": return t("upload.stageValidating");
    case "ready": return t("upload.stageReady");
    case "committing": return t("upload.stageCommitting");
    case "completed": return t("upload.stageCompleted");
    case "failed": return t("upload.stageFailed");
    default: return stage;
  }
}

function fmtSize(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function fixMojibake(str?: string | null): string {
  if (!str) return "—";
  // If the string already contains characters above 0xFF (such as Devanagari \u0900-\u097F), it's already Unicode!
  if (/[\u0100-\uFFFF]/.test(str)) {
    return str;
  }
  try {
    if (/[\xC0-\xFF][\x80-\xBF]/.test(str) || /à[¤¥]/.test(str)) {
      const bytes = new Uint8Array([...str].map((c) => c.charCodeAt(0) & 0xff));
      const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (decoded && !decoded.includes("\uFFFD")) {
        return decoded;
      }
    }
  } catch {
    // fallback
  }
  return str;
}

function download(name: string, content: string, mime = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob(["\ufeff" + content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

interface UploadBatchItem {
  id: string;
  upload_id?: string;
  file_name?: string;
  file_size?: number;
  source_period?: string;
  checksum?: string;
  total_rows?: number;
  accepted_count?: number;
  rejected_count?: number;
  new_record_count?: number;
  updated_record_count?: number;
  movement_count?: number;
  warning_count?: number;
  status?: string;
  uploaded_by?: string;
  uploaded_at?: string;
  createdAt?: string;
}

export default function DataUploadPage() {
  const { language, t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);

  const mayView = true;
  const mayUpload = true;
  const mayCommit = true;

  const filters = useMemo(() => [
    { key: "all" as const, label: t("upload.filterAll") },
    { key: "new" as const, label: t("upload.filterNew") },
    { key: "update" as const, label: t("upload.filterUpdate") },
    { key: "movement" as const, label: t("upload.filterMovement") },
    { key: "error" as const, label: t("upload.filterError") },
    { key: "warning" as const, label: t("upload.filterWarning") },
  ], [t]);

  const [uploadHistory, setUploadHistory] = useState<UploadBatchItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [sheet, setSheet] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [fatal, setFatal] = useState("");
  const [dragging, setDragging] = useState(false);
  const [filter, setFilter] = useState<"all" | "new" | "update" | "movement" | "error" | "warning">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [detail, setDetail] = useState<PreviewRow | null>(null);
  const [uploadId, setUploadId] = useState("");

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const histRes = await apiClient.get('/admin/upload-history');
      if (histRes.status === 200 && histRes.data?.success && Array.isArray(histRes.data.data)) {
        setUploadHistory(histRes.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch upload history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    // Purge deprecated heavy localStorage cache
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("enirikshan.upload.v1");
      } catch {
        // ignore
      }
    }
    fetchHistory();
  }, []);

  const lastBatch = uploadHistory[0];

  const reset = () => {
    setFile(null);
    setSheetNames([]);
    setSheet("");
    setResult(null);
    setFatal("");
    setStage("idle");
    setProgress(0);
    setPage(1);
  };

  const runServerValidation = async (targetFile: File, sheetNameOverride?: string) => {
    setFatal("");
    setStage("uploading");
    setProgress(20);

    try {
      const formData = new FormData();
      formData.append("file", targetFile);
      formData.append("fileName", encodeURIComponent(targetFile.name));
      if (sheetNameOverride || sheet) {
        formData.append("sheetName", sheetNameOverride || sheet);
      }

      setStage("reading");
      setProgress(40);

      const res = await apiClient.post("/admin/upload-validate", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const p = Math.round((progressEvent.loaded * 40) / progressEvent.total) + 20;
            setProgress(Math.min(60, p));
          }
        },
      });

      setStage("validating");
      setProgress(85);

      if (!res.data?.success || !res.data?.data) {
        throw new Error(res.data?.message || (language === "mr" ? "पडताळणी अयशस्वी." : "Validation failed."));
      }

      const valData: ValidationResult & { uploadId?: string } = res.data.data;
      if (targetFile?.name) {
        valData.file.fileName = targetFile.name;
      }
      setResult(valData);
      setSheetNames(valData.file.sheetNames || [valData.file.sheetName]);
      setSheet(valData.file.sheetName);
      if (valData.uploadId) {
        setUploadId(valData.uploadId);
      }
      setProgress(100);
      setStage("ready");
      setPage(1);

      toast.success(
        language === "mr"
          ? `सर्व्हर पडताळणी पूर्ण — ${valData.totals.valid}/${valData.totals.total} rows वैध`
          : `Server extraction & validation complete — ${valData.totals.valid}/${valData.totals.total} rows valid`
      );
    } catch (e: any) {
      setStage("failed");
      setProgress(0);
      const msg = e.response?.data?.message || (e instanceof Error ? e.message : (language === "mr" ? "पडताळणी अयशस्वी." : "Validation failed."));
      setFatal(msg);
      toast.error(msg || t("upload.toastValidationFailed"));
    }
  };

  const accept = async (f: File) => {
    setFatal("");
    setResult(null);
    if (!f.name.toLowerCase().endsWith(".xlsx")) {
      setFatal(t("upload.toastOnlyXlsx"));
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      setFatal(language === "mr" ? `फाइल मर्यादेपेक्षा मोठी आहे (कमाल ${fmtSize(MAX_FILE_BYTES)}).` : `File is larger than limit (max ${fmtSize(MAX_FILE_BYTES)}).`);
      return;
    }
    setFile(f);
    await runServerValidation(f);
  };

  const handleSheetChange = async (newSheet: string) => {
    setSheet(newSheet);
    if (file) {
      await runServerValidation(file, newSheet);
    }
  };

  const validate = async () => {
    if (!file) return;
    await runServerValidation(file, sheet);
  };

  const commit = async () => {
    if (!result || !mayCommit) return;
    setConfirmOpen(false);
    setStage("committing");
    try {
      const validRows = result.rows
        .filter((r) => r.errors.length === 0 && r.recordType !== "duplicate")
        .map((r) => ({
          computer_number: r.row.computerNumber,
          subject: r.row.subject,
          sender_details: r.row.senderRaw || r.row.senderName || "",
          sender_name: r.row.senderName || "",
          sender_mobile: r.row.senderMobile || "Not Available",
          sender_email: r.row.senderEmail || "Not Available",
          sender_address: r.row.senderAddress || "",
          remarks: r.row.remarks || "",
          sent_to: r.row.sentToRaw || r.row.sentToName || "",
          sent_to_name: r.row.sentToName || "",
          sent_to_department: r.row.sentToDepartment || "",
          current_file_number: r.row.currentFileNumber || "",
          currently_with: r.row.currentlyWithRaw || r.row.currentlyWithName || "",
          currently_with_name: r.row.currentlyWithName || "",
          currently_with_department: r.row.currentlyWithDepartment || "",
          action_taken_by_department: r.row.actionTakenByDepartment || "",
          status: r.row.status,
          category: r.row.categoryName || "",
        }));

      const res = await apiClient.post('/admin/upload', {
        uploadId,
        data: validRows,
        metadata: {
          fileName: file?.name || fixMojibake(result.file.fileName),
          fileSize: file?.size || 0,
          sourcePeriod: result.file.sourcePeriod,
          checksum: result.file.checksum,
          totalRows: result.totals.total,
          warningCount: result.totals.warnings,
          rejectedCount: result.totals.invalid + result.totals.duplicate
        }
      });
      if (!res.data.success) throw new Error(res.data.message || "Upload failed");
      const out = res.data.data;

      // Refresh upload history from PostgreSQL database
      await fetchHistory();

      setStage("completed");
      toast.success(
        language === "mr"
          ? `आयात पूर्ण — ${out.inserted} नवीन, ${out.updated} अद्ययावत, ${out.movements} हालचाल नोंदी`
          : `Import complete — ${out.inserted} new, ${out.updated} updated, ${out.movements} movement records`,
      );
    } catch {
      setStage("failed");
      setFatal(t("upload.toastImportFailedDesc"));
      toast.error(t("upload.toastImportFailed"));
    }
  };

  const filtered = useMemo(() => {
    if (!result) return [];
    const q = search.trim().toLowerCase();
    return result.rows.filter((p) => {
      if (filter === "new" && p.recordType !== "new") return false;
      if (filter === "update" && p.recordType !== "update") return false;
      if (filter === "movement" && !p.movementFields.length) return false;
      if (filter === "error" && !p.errors.length) return false;
      if (filter === "warning" && !p.warnings.length) return false;
      if (!q) return true;
      return (
        p.row.computerNumber.toLowerCase().includes(q) ||
        p.row.subject.toLowerCase().includes(q) ||
        p.row.senderName.toLowerCase().includes(q) ||
        p.row.currentlyWithName.toLowerCase().includes(q)
      );
    });
  }, [result, filter, search]);

  const pageSize = 15;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (!mayView) {
    return (
      <>
        <PageHeader title={t("upload.title")} subtitle={t("upload.accessDenied")} />
        <div className="p-6">
          <SectionCard title={t("upload.accessRestricted")}>
            <p className="flex items-center gap-2 text-sm text-destructive">
              <ShieldAlert className="size-4" /> {t("upload.adminRequired")}
            </p>
          </SectionCard>
        </div>
      </>
    );
  }

  const busy = ["uploading", "reading", "detecting", "normalizing", "validating", "committing"].includes(stage);

  return (
    <>
      <PageHeader
        title={t("upload.title")}
        subtitle={t("upload.subtitle")}
        breadcrumbs={[
          { label: t("upload.breadcrumbSystem") },
          { label: t("upload.breadcrumbAdmin") },
          { label: t("upload.breadcrumbUpload") },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => {
                const apiBase = apiClient.defaults.baseURL || "http://localhost:5080/api/v1";
                window.open(`${apiBase}/admin/letter-template`, "_blank");
              }}
            >
              <Download className="size-3.5" /> {language === "mr" ? "नमुना एक्सेल" : "Sample Template"}
            </Button>
            {result && (
              <Button
                size="sm"
                variant="outline"
                className="gap-1"
                onClick={() => download(`${uploadId || "upload"}-errors.csv`, errorReportCsv(result))}
              >
                <Download className="size-3.5" /> {t("upload.errorReport")}
              </Button>
            )}
          </div>
        }
      />

      <div className="space-y-3 p-4 sm:p-6">
        {/* Latest sync summary */}
        <SectionCard title={t("upload.lastSyncTitle")} description={t("upload.lastSyncDesc")}>
          {lastBatch ? (
            <dl className="grid gap-2 text-xs sm:grid-cols-4">
              <Field label={t("upload.dateTime")} value={new Date(lastBatch.uploaded_at || lastBatch.createdAt || "").toLocaleString(language === "mr" ? "mr-IN" : "en-IN")} />
              <Field label={t("upload.sourcePeriod")} value={lastBatch.source_period || "—"} />
              <Field label={t("upload.processedRecords")} value={`${lastBatch.accepted_count ?? 0}/${lastBatch.total_rows ?? 0}`} />
              <Field label={t("upload.status")} value={lastBatch.status || "Committed"} />
            </dl>
          ) : (
            <p className="text-xs text-muted-foreground">
              {loadingHistory ? t("upload.loadingData") : t("upload.noUploadsYet")}
            </p>
          )}
        </SectionCard>

        {/* Upload zone */}
        <SectionCard
          title={t("upload.fileUploadTitle")}
          description={`${t("upload.fileUploadDesc")} ${fmtSize(MAX_FILE_BYTES)}`}
          actions={
            file ? (
              <Button size="sm" variant="ghost" className="h-8 gap-1 text-xs text-destructive" onClick={reset}>
                <Trash2 className="size-3.5" /> {t("upload.removeFile")}
              </Button>
            ) : undefined
          }
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void accept(f);
              e.target.value = "";
            }}
          />
          {!file ? (
            <button
              type="button"
              disabled={!mayUpload}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void accept(f);
              }}
              className={`flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed px-4 py-10 text-center transition-colors disabled:opacity-50 ${dragging ? "border-primary bg-primary/[0.06]" : "border-border bg-muted/30 hover:border-primary/40"
                }`}
            >
              <Upload className="size-6 text-muted-foreground" />
              <span className="text-sm font-medium">{t("upload.dragDropTitle")}</span>
              <span className="text-[11px] text-muted-foreground">{t("upload.dragDropSubtitle")}</span>
            </button>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-border bg-card p-3">
                <FileSpreadsheet className="size-5 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{file.name}</span>
                  <span className="block text-[11px] text-muted-foreground">{fmtSize(file.size)}</span>
                </span>
                {sheetNames.length > 1 && (
                  <span className="flex items-center gap-1.5">
                    <Label className="text-[11px]">{t("upload.sheet")}</Label>
                    <Select value={sheet} onValueChange={handleSheetChange}>
                      <SelectTrigger className="h-8 w-44 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {sheetNames.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </span>
                )}
                <Button size="sm" disabled={!mayUpload || busy} onClick={() => void validate()} className="gap-1">
                  {busy ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />} {t("upload.validateBtn")}
                </Button>
                <Button size="sm" variant="outline" className="gap-1" onClick={reset}>
                  <X className="size-3.5" /> {t("upload.cancelBtn")}
                </Button>
              </div>

              {stage !== "idle" && (
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{getStageLabel(stage, t)}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {result
                        ? `${result.totals.valid} ${t("upload.validRows")} / ${result.totals.total} ${t("upload.totalRows")} · ${t("upload.errorsCount")} ${result.rows.reduce((n, p) => n + p.errors.length, 0)}`
                        : `${file.name}`}
                      {uploadId ? ` · ${uploadId}` : ""}
                    </span>
                  </div>
                  <Progress value={progress} className="mt-2 h-1.5" />
                </div>
              )}

              {fatal && (
                <p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0" /> {fatal}
                </p>
              )}
            </div>
          )}
          <p className="mt-3 text-[11px] text-muted-foreground">
            {t("upload.expectedCols")}: {SOURCE_COLUMNS.join(" · ")} — {t("upload.autoDetectedHeader")}
          </p>
        </SectionCard>

        {result && (
          <>
            {/* Source file information */}
            <SectionCard title={t("upload.sourceFileInfoTitle")}>
              <dl className="grid gap-2 text-xs sm:grid-cols-3 lg:grid-cols-4">
                <Field label={t("upload.fileName")} value={file?.name || fixMojibake(result.file.fileName)} />
                <Field label={t("upload.fileSize")} value={fmtSize(result.file.fileSize)} />
                <Field label={t("upload.sheet")} value={result.file.sheetName} />
                <Field label={t("upload.headerRow")} value={`${t("upload.rowLabel")} ${result.file.headerRow}`} />
                <Field label={t("upload.sourcePeriod")} value={result.file.sourcePeriod || (language === "mr" ? "ओळखता आला नाही — पुनरावलोकन आवश्यक" : "Could not detect — review needed")} />
                <Field label={t("upload.checksum")} value={result.file.checksum} />
                <Field
                  label={t("upload.unknownColumns")}
                  value={result.file.unknownColumns.length ? result.file.unknownColumns.join(", ") : t("upload.none")}
                />
                <Field label={t("upload.uploadId")} value={uploadId} />
              </dl>
              {result.repeatedFile && (
                <p className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {t("upload.repeatedFileWarning")}
                </p>
              )}
            </SectionCard>

            {/* Validation summary */}
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <Kpi label={t("upload.kpiTotal")} value={result.totals.total} />
              <Kpi label={t("upload.kpiValid")} value={result.totals.valid} tone="ok" />
              <Kpi label={t("upload.kpiInvalid")} value={result.totals.invalid} tone="bad" />
              <Kpi label={t("upload.kpiDuplicate")} value={result.totals.duplicate} tone="bad" />
              <Kpi label={t("upload.kpiNew")} value={result.totals.newRecords} />
              <Kpi label={t("upload.kpiUpdated")} value={result.totals.updates} />
            </div>

            {/* Preview table */}
            <SectionCard
              title={t("upload.previewTitle")}
              description={t("upload.previewDesc")}
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  <Input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder={t("upload.searchPlaceholder")}
                    className="h-8 w-52 text-xs"
                  />
                  {filters.map((f) => (
                    <Button
                      key={f.key}
                      size="sm"
                      variant={filter === f.key ? "default" : "outline"}
                      className="h-8 px-2 text-[11px]"
                      onClick={() => {
                        setFilter(f.key);
                        setPage(1);
                      }}
                    >
                      {f.label}
                    </Button>
                  ))}
                </div>
              }
            >
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[1000px] text-[13px]">
                  <thead className="bg-muted/60 text-left text-[11px] uppercase text-muted-foreground">
                    <tr>
                      {[
                        t("upload.colRow"),
                        t("upload.colComputerNumber"),
                        t("upload.colSubject"),
                        t("upload.colSender"),
                        t("upload.colSentTo"),
                        t("upload.colCurrentlyWith"),
                        t("upload.colStatus"),
                        t("upload.colActionTaken"),
                        t("upload.colType"),
                        ""
                      ].map(
                        (h, idx) => (
                          <th key={idx} className="whitespace-nowrap px-2.5 py-2 font-semibold">
                            {h}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((p) => (
                      <tr key={`${p.row.sourceRowNumber}-${p.row.computerNumber}`} className="border-t border-border">
                        <td className="px-2.5 py-2 tabular-nums">{p.row.sourceRowNumber}</td>
                        <td className="px-2.5 py-2 font-medium">{p.row.computerNumber || "—"}</td>
                        <td className="max-w-[260px] truncate px-2.5 py-2">{p.row.subject}</td>
                        <td className="max-w-[200px] px-2.5 py-2">
                          <div className="text-xs">
                            <span className="font-medium text-foreground block truncate">{p.row.senderName || "—"}</span>
                            {p.row.senderAddress && (
                              <span className="text-[11px] text-muted-foreground block truncate">{p.row.senderAddress}</span>
                            )}
                          </div>
                        </td>
                        <td className="max-w-[190px] px-2.5 py-2">
                          <div className="text-xs">
                            <span className="font-medium text-foreground block truncate">{p.row.sentToName || "—"}</span>
                            {p.row.sentToDepartment && (
                              <span className="text-[11px] text-muted-foreground block truncate">{p.row.sentToDepartment}</span>
                            )}
                          </div>
                        </td>
                        <td className="max-w-[190px] px-2.5 py-2">
                          <div className="text-xs">
                            <span className="font-medium text-foreground block truncate">{p.row.currentlyWithName || "—"}</span>
                            {p.row.currentlyWithDepartment && (
                              <span className="text-[11px] text-muted-foreground block truncate">{p.row.currentlyWithDepartment}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 py-2">{p.row.status || "—"}</td>
                        <td className="max-w-[160px] truncate px-2.5 py-2">{p.row.actionTakenByDepartment || "—"}</td>
                        <td className="px-2.5 py-2">
                          <RecordBadge p={p} />
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => setDetail(p)}>
                            {t("upload.detailsBtn")}
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {!rows.length && (
                      <tr>
                        <td colSpan={10} className="px-2.5 py-6 text-center text-xs text-muted-foreground">
                          {t("upload.noRowsMatching")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {filtered.length} {t("upload.totalRows")} · {t("upload.page")} {page}/{pages}
                </span>
                <span className="flex gap-1.5">
                  <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                    {t("upload.prevBtn")}
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                    {t("upload.nextBtn")}
                  </Button>
                </span>
              </div>
            </SectionCard>

            {/* Import action */}
            <SectionCard title={t("upload.importActionTitle")} description={t("upload.importActionDesc")}>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" disabled={!mayCommit || stage === "committing" || stage === "completed" || !result.totals.valid} onClick={() => setConfirmOpen(true)}>
                  {t("upload.confirmImportBtn")}
                </Button>
                <Button size="sm" variant="outline" onClick={reset}>
                  {t("upload.cancelBtn")}
                </Button>
                {!mayCommit && (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <ShieldAlert className="size-3.5" /> {t("upload.readOnlyNotice")}
                  </span>
                )}
                {stage === "completed" && (
                  <span className="flex items-center gap-1 text-xs text-emerald-600">
                    <CheckCircle2 className="size-3.5" /> {t("upload.importSuccess")} — {uploadId}
                  </span>
                )}
              </div>
            </SectionCard>
          </>
        )}

        {/* Recent upload history */}
        <SectionCard title={t("upload.recentHistoryTitle")} description={t("upload.recentHistoryDesc")}>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[980px] text-[13px]">
              <thead className="bg-muted/60 text-left text-[11px] uppercase text-muted-foreground">
                <tr>
                  {[
                    t("upload.historyColUploadId"),
                    t("upload.historyColDate"),
                    t("upload.historyColFile"),
                    t("upload.historyColPeriod"),
                    t("upload.historyColTotal"),
                    t("upload.historyColAccepted"),
                    t("upload.historyColRejected"),
                    t("upload.historyColNew"),
                    t("upload.historyColUpdated"),
                    t("upload.historyColMovement"),
                    t("upload.historyColWarning"),
                    t("upload.historyColStatus"),
                    t("upload.historyColUploadedBy")
                  ].map(
                    (h, idx) => (
                      <th key={idx} className="whitespace-nowrap px-2.5 py-2 font-semibold">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {uploadHistory.slice(0, 15).map((b) => (
                  <tr key={b.id || b.upload_id} className="border-t border-border">
                    <td className="px-2.5 py-2 font-medium">{b.upload_id || b.id}</td>
                    <td className="whitespace-nowrap px-2.5 py-2">{new Date(b.uploaded_at || b.createdAt || "").toLocaleString(language === "mr" ? "mr-IN" : "en-IN")}</td>
                    <td className="max-w-[200px] truncate px-2.5 py-2">{fixMojibake(b.file_name)}</td>
                    <td className="max-w-[160px] truncate px-2.5 py-2">{b.source_period || "—"}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.total_rows ?? 0}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.accepted_count ?? 0}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.rejected_count ?? 0}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.new_record_count ?? 0}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.updated_record_count ?? 0}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.movement_count ?? 0}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.warning_count ?? 0}</td>
                    <td className="px-2.5 py-2">
                      <Badge variant={b.status === "Committed" ? "default" : b.status === "Failed" ? "destructive" : "secondary"}>
                        {b.status || "Committed"}
                      </Badge>
                    </td>
                    <td className="max-w-[160px] truncate px-2.5 py-2">{b.uploaded_by || t("upload.adminUser")}</td>
                  </tr>
                ))}
                {!uploadHistory.length && (
                  <tr>
                    <td colSpan={13} className="px-2.5 py-6 text-center text-xs text-muted-foreground">
                      {loadingHistory ? (
                        <span className="flex items-center justify-center gap-1">
                          <Loader2 className="size-4 animate-spin" /> {t("upload.loadingData")}
                        </span>
                      ) : (
                        <>
                          <History className="mx-auto mb-1 size-4" /> {t("upload.noUploadsYet")}
                        </>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      {/* Row detail */}
      <Dialog open={Boolean(detail)} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[80vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm">{t("upload.dialogRowDetails")} {detail?.row.sourceRowNumber} — {detail?.row.computerNumber}</DialogTitle>
            <DialogDescription className="text-xs">{t("upload.dialogRowDesc")}</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-xs">
              <dl className="grid gap-2 sm:grid-cols-2">
                <Field label="Computer Number" value={detail.row.computerNumber} />
                <Field label="Subject" value={detail.row.subject} />
                <Field label="Category" value={detail.row.categoryName || "—"} />
                <Field label="Status" value={detail.row.status} />
                
                {/* 6. Sender Details Segregation */}
                <Field label="Sender Name" value={detail.row.senderName || "—"} />
                <Field label="Sender Address" value={detail.row.senderAddress || "—"} />
                <Field label="Sender Mobile Number" value={detail.row.senderMobile || "Not Available"} />
                <Field label="Sender Email" value={detail.row.senderEmail || "Not Available"} />
                {detail.row.senderRaw && detail.row.senderRaw !== detail.row.senderName && (
                  <Field label="Sender Details (Raw)" value={detail.row.senderRaw} />
                )}

                {/* Sent To Segregation */}
                <Field label="Sent To Name" value={detail.row.sentToName || "—"} />
                <Field label="Sent To Department" value={detail.row.sentToDepartment || "—"} />
                {detail.row.sentToRaw && detail.row.sentToRaw !== `${detail.row.sentToName} - ${detail.row.sentToDepartment}` && (
                  <Field label="Sent To (Raw)" value={detail.row.sentToRaw} />
                )}

                {/* Currently With Segregation */}
                <Field label="Currently With Name" value={detail.row.currentlyWithName || "—"} />
                <Field label="Currently With Department" value={detail.row.currentlyWithDepartment || "—"} />
                {detail.row.currentlyWithRaw && detail.row.currentlyWithRaw !== `${detail.row.currentlyWithName} - ${detail.row.currentlyWithDepartment}` && (
                  <Field label="Currently With (Raw)" value={detail.row.currentlyWithRaw} />
                )}

                <Field label="Current File Number" value={detail.row.currentFileNumber} />
                <Field label="Action Taken By Department" value={detail.row.actionTakenByDepartment} />
                <Field label="Remarks" value={detail.row.remarks} />
                <Field
                  label={t("upload.fieldMovement")}
                  value={detail.movementFields.length ? detail.movementFields.join(", ") : t("upload.noMovementChanges")}
                />
              </dl>

              {[...detail.errors, ...detail.warnings].map((e) => (
                <p
                  key={e.id}
                  className={`flex items-start gap-2 rounded-lg border p-2 ${e.severity === "error"
                    ? "border-destructive/30 bg-destructive/5 text-destructive"
                    : "border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-400"
                    }`}
                >
                  {e.severity === "error" ? <CircleAlert className="mt-0.5 size-3.5 shrink-0" /> : <Info className="mt-0.5 size-3.5 shrink-0" />}
                  <span>
                    <b>{e.field}:</b> {e.message}
                  </span>
                </p>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Commit confirmation */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-sm">{t("upload.confirmDialogTitle")}</DialogTitle>
            <DialogDescription className="text-xs">
              {result &&
                (language === "mr"
                  ? `${result.totals.valid} वैध rows मास्टर भांडारात नोंदवल्या जातील — ${result.totals.newRecords} नवीन, ${result.totals.updates} अद्ययावत, ${result.totals.movements} हालचाल नोंदी. ${result.totals.invalid + result.totals.duplicate} rows quarantine राहतील.`
                  : `${result.totals.valid} valid rows will be committed to master database — ${result.totals.newRecords} new, ${result.totals.updates} updated, ${result.totals.movements} movement records. ${result.totals.invalid + result.totals.duplicate} rows will remain quarantined.`
                )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setConfirmOpen(false)}>
              {t("upload.dialogNo")}
            </Button>
            <Button size="sm" onClick={commit}>
              {t("upload.dialogYes")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-2.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words text-xs font-medium">{value || "—"}</dd>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: number; tone?: "ok" | "bad" }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p
        className={`mt-1 text-2xl font-semibold tabular-nums ${tone === "ok" ? "text-emerald-600" : tone === "bad" ? "text-destructive" : ""
          }`}
      >
        {value}
      </p>
    </div>
  );
}

function RecordBadge({ p }: { p: PreviewRow }) {
  const { language } = useTranslation();
  if (p.errors.length)
    return <Badge variant="destructive">{p.recordType === "duplicate" ? (language === "mr" ? "डुप्लिकेट" : "Duplicate") : (language === "mr" ? "अवैध" : "Invalid")}</Badge>;
  if (p.recordType === "duplicate")
    return <Badge variant="outline" className="border-dashed text-muted-foreground">{language === "mr" ? "डुप्लिकेट" : "Duplicate"}</Badge>;
  if (p.movementFields.length) return <Badge className="bg-amber-500 text-white hover:bg-amber-500">{language === "mr" ? "हालचाल" : "Movement"}</Badge>;
  if (p.recordType === "new") return <Badge>{language === "mr" ? "नवीन" : "New"}</Badge>;
  return <Badge variant="secondary">{language === "mr" ? "अद्ययावत" : "Update"}</Badge>;
}
