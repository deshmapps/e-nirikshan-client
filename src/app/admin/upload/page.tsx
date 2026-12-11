"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleAlert,
  Download,
  Edit3,
  FileSpreadsheet,
  FlaskConical,
  History,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Tags,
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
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
import { MAX_FILE_BYTES, SOURCE_COLUMNS, errorReportCsv } from "@/lib/en/upload";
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
  if (/[\u0100-\uFFFF]/.test(str)) return str;
  try {
    if (/[\xC0-\xFF][\x80-\xBF]/.test(str) || /à[¤¥]/.test(str)) {
      const bytes = new Uint8Array([...str].map((c) => c.charCodeAt(0) & 0xff));
      const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (decoded && !decoded.includes("\uFFFD")) return decoded;
    }
  } catch {}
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

export default function DataUploadPage() {
  const { language, t } = useTranslation();
  const isEn = language === "en";
  const inputRef = useRef<HTMLInputElement>(null);
  const masterInputRef = useRef<HTMLInputElement>(null);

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
    { key: "unclassified" as const, label: isEn ? "Unclassified" : "अवर्गीकृत" },
  ], [t, isEn]);

  // Upload History & Profiles
  const [uploadHistory, setUploadHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [notifySenderNew, setNotifySenderNew] = useState(false);
  const [notifySenderUpdate, setNotifySenderUpdate] = useState(false);
  const [notifyOfficerMode, setNotifyOfficerMode] = useState<"DIGEST" | "PER_LETTER" | "NONE">("DIGEST");
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<any | null>(null);

  // Category Master Rules & Tester
  const [catRules, setCatRules] = useState<any[]>([]);
  const [primaryCategories, setPrimaryCategories] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [unclassifiedDbCount, setUnclassifiedDbCount] = useState(0);
  const [loadingRules, setLoadingRules] = useState(false);
  const [reclassifying, setReclassifying] = useState(false);
  const [uploadingMaster, setUploadingMaster] = useState(false);
  const [ruleSearch, setRuleSearch] = useState("");
  const [editingRule, setEditingRule] = useState<any | null>(null);
  const [savingRule, setSavingRule] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const [testSubject, setTestSubject] = useState("");
  const [testResult, setTestResult] = useState<any | null>(null);

  // Validation & Preview state
  const [file, setFile] = useState<File | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [sheet, setSheet] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<(ValidationResult & { serverPaginated?: boolean }) | null>(null);
  const [serverRows, setServerRows] = useState<PreviewRow[]>([]);
  const [serverTotal, setServerTotal] = useState(0);
  const [fatal, setFatal] = useState("");
  const [dragging, setDragging] = useState(false);
  const [filter, setFilter] = useState<"all" | "new" | "update" | "movement" | "error" | "warning" | "unclassified">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [detail, setDetail] = useState<PreviewRow | null>(null);
  const [uploadId, setUploadId] = useState("");
  const pageSize = 15;

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const histRes = await apiClient.get("/admin/upload-history");
      if (histRes.status === 200 && histRes.data?.success && Array.isArray(histRes.data.data)) {
        setUploadHistory(histRes.data.data);
      }
    } catch {} finally {
      setLoadingHistory(false);
    }
  }, []);

  const fetchCategoryRules = useCallback(async () => {
    setLoadingRules(true);
    try {
      const [rulesRes, mastersRes] = await Promise.all([
        apiClient.get("/masters/category-rules"),
        apiClient.get("/masters"),
      ]);
      if (rulesRes.data?.success && rulesRes.data.data) {
        setCatRules(rulesRes.data.data.rules || []);
        setPrimaryCategories(rulesRes.data.data.primaryCategories || []);
        setUnclassifiedDbCount(rulesRes.data.data.unclassifiedCount ?? 0);
      }
      if (mastersRes.data?.success && mastersRes.data.data?.departments) {
        setDepartments(mastersRes.data.data.departments);
      }
    } catch {} finally {
      setLoadingRules(false);
    }
  }, []);

  const fetchProfiles = useCallback(async () => {
    try {
      const res = await apiClient.get("/admin/upload-profiles");
      if (res.data?.success && Array.isArray(res.data.data)) {
        setProfiles(res.data.data);
        const def = res.data.data.find((p: any) => p.is_default) || res.data.data[0];
        if (def && !selectedProfileId) {
          setSelectedProfileId(def.id);
          setNotifySenderNew(Boolean(def.notify_sender_on_new));
          setNotifySenderUpdate(Boolean(def.notify_sender_on_update));
          setNotifyOfficerMode(def.notify_officer_mode || "DIGEST");
        }
      }
    } catch {}
  }, [selectedProfileId]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try { window.localStorage.removeItem("enirikshan.upload.v1"); } catch {}
    }
    void fetchHistory();
    void fetchCategoryRules();
    void fetchProfiles();
  }, [fetchHistory, fetchCategoryRules, fetchProfiles]);

  // Fetch server-paginated preview rows when staging > 500 rows
  useEffect(() => {
    if (!result?.serverPaginated || !uploadId) return;
    apiClient
      .get(`/admin/upload-preview/${encodeURIComponent(uploadId)}`, {
        params: { page, pageSize, filter, search },
      })
      .then((res) => {
        if (res.data?.success && res.data.data) {
          setServerRows(res.data.data.rows || []);
          setServerTotal(res.data.data.total || 0);
        }
      })
      .catch(() => {});
  }, [result?.serverPaginated, uploadId, page, filter, search]);

  const lastBatch = uploadHistory[0];

  const reset = () => {
    setFile(null);
    setSheetNames([]);
    setSheet("");
    setResult(null);
    setServerRows([]);
    setServerTotal(0);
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
      if (selectedProfileId) formData.append("profileId", selectedProfileId);
      if (sheetNameOverride || sheet) formData.append("sheetName", sheetNameOverride || sheet);

      setStage("reading");
      setProgress(40);

      const res = await apiClient.post("/admin/upload-validate", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (pe) => {
          if (pe.total) setProgress(Math.min(60, Math.round((pe.loaded * 40) / pe.total) + 20));
        },
      });

      setStage("validating");
      setProgress(85);

      if (!res.data?.success || !res.data?.data) {
        throw new Error(res.data?.message || (isEn ? "Validation failed." : "पडताळणी अयशस्वी."));
      }

      const valData = res.data.data as ValidationResult & { uploadId?: string; serverPaginated?: boolean };
      if (targetFile?.name) valData.file.fileName = targetFile.name;
      setResult(valData);
      setSheetNames(valData.file.sheetNames || [valData.file.sheetName]);
      setSheet(valData.file.sheetName);
      if (valData.uploadId) setUploadId(valData.uploadId);
      setProgress(100);
      setStage("ready");
      setPage(1);

      toast.success(
        isEn
          ? `Server extraction complete — ${valData.totals.valid}/${valData.totals.total} rows valid`
          : `सर्व्हर पडताळणी पूर्ण — ${valData.totals.valid}/${valData.totals.total} rows वैध`
      );
    } catch (e: any) {
      setStage("failed");
      setProgress(0);
      const msg = e.response?.data?.message || (e instanceof Error ? e.message : "Validation failed.");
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
      setFatal(isEn ? `File is larger than limit (max ${fmtSize(MAX_FILE_BYTES)}).` : `फाइल मर्यादेपेक्षा मोठी आहे (कमाल ${fmtSize(MAX_FILE_BYTES)}).`);
      return;
    }
    setFile(f);
    await runServerValidation(f);
  };

  const handleSheetChange = async (newSheet: string) => {
    setSheet(newSheet);
    if (file) await runServerValidation(file, newSheet);
  };

  const validate = async () => {
    if (file) await runServerValidation(file, sheet);
  };

  const commit = async () => {
    if (!result || !mayCommit) return;
    setConfirmOpen(false);
    setStage("committing");
    try {
      const res = await apiClient.post("/admin/upload/commit", {
        uploadId,
        metadata: {
          profileId: selectedProfileId || null,
          fileName: file?.name || fixMojibake(result.file.fileName),
          fileSize: file?.size || result.file.fileSize || 0,
          notifySenderOnNew: notifySenderNew,
          notifySenderOnUpdate: notifySenderUpdate,
          notifyOfficerMode,
        },
      });
      if (!res.data.success) throw new Error(res.data.message || "Upload failed");
      const out = res.data.data;

      await Promise.all([fetchHistory(), fetchCategoryRules()]);
      setStage("completed");
      toast.success(
        isEn
          ? `Import complete — ${out.inserted} new, ${out.updated} updated, ${out.movements} movements, ${out.officersSynced || 0} officers synced, ${out.digestsSent || 0} officer digests, ${out.senderMessagesSent || 0} sender alerts`
          : `आयात पूर्ण — ${out.inserted} नवीन, ${out.updated} अद्ययावत, ${out.movements} हालचाली, ${out.officersSynced || 0} अधिकारी, ${out.digestsSent || 0} सारांश सूचना`
      );
    } catch {
      setStage("failed");
      setFatal(t("upload.toastImportFailedDesc"));
      toast.error(t("upload.toastImportFailed"));
    }
  };

  const handleOverrideStagedCategory = async (computerNumber: string, subcategoryId: string) => {
    if (!uploadId || !subcategoryId) return;
    try {
      const res = await apiClient.post("/admin/upload/override-row", {
        uploadId,
        computerNumber,
        subcategoryId,
      });
      if (res.data?.success) {
        const subRule = catRules.find((r) => r.id === subcategoryId);
        if (result) {
          setResult({
            ...result,
            totals: res.data.data.totals || result.totals,
            rows: result.rows.map((item) =>
              item.row.computerNumber === computerNumber && subRule
                ? {
                    ...item,
                    row: {
                      ...item.row,
                      primaryCategoryId: subRule.primary_category_id,
                      primaryCategory: subRule.primary_category,
                      subcategory: subRule.subcategory,
                      subcategoryId: subRule.id,
                      classificationMethod: "MANUAL_OVERRIDE",
                    },
                  }
                : item
            ),
          });
        }
        if (result?.serverPaginated) {
          setServerRows((prev) =>
            prev.map((item) =>
              item.row.computerNumber === computerNumber && subRule
                ? {
                    ...item,
                    row: {
                      ...item.row,
                      primaryCategoryId: subRule.primary_category_id,
                      primaryCategory: subRule.primary_category,
                      subcategory: subRule.subcategory,
                      subcategoryId: subRule.id,
                      classificationMethod: "MANUAL_OVERRIDE",
                    },
                  }
                : item
            )
          );
        }
        toast.success(isEn ? `Updated category for ${computerNumber}` : `${computerNumber} ची वर्गवारी अद्ययावत`);
      }
    } catch {
      toast.error("Failed to override row category");
    }
  };

  const handleCategoryMasterUpload = async (masterFile: File) => {
    setUploadingMaster(true);
    try {
      const fd = new FormData();
      fd.append("file", masterFile);
      const res = await apiClient.post("/masters/category-rules/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (!res.data?.success) throw new Error(res.data?.message || "Upload failed");
      toast.success(
        isEn
          ? `Category Master synced (${res.data.data.upserted} rules)`
          : `Category Master अद्ययावत (${res.data.data.upserted} नियम)`
      );
      await fetchCategoryRules();
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Category Master upload failed");
    } finally {
      setUploadingMaster(false);
    }
  };

  const handleReclassifyAll = async (onlyUnclassified = false) => {
    setReclassifying(true);
    try {
      const res = await apiClient.post("/masters/category-rules/reclassify", { onlyUnclassified });
      if (!res.data?.success) throw new Error("Reclassification failed");
      const d = res.data.data;
      toast.success(
        isEn
          ? `Reclassified ${d.classified}/${d.total} letters (${d.unclassified} unclassified)`
          : `पुनर्वर्गीकरण पूर्ण — ${d.classified}/${d.total} पत्रे वर्गीकृत (${d.unclassified} अवर्गीकृत)`
      );
      await fetchCategoryRules();
    } catch {
      toast.error(isEn ? "Reclassification failed" : "पुनर्वर्गीकरण अयशस्वी");
    } finally {
      setReclassifying(false);
    }
  };

  const openNewRule = () => {
    setEditingRule({
      id: null,
      primary_category_id: primaryCategories[0]?.code || "PC01",
      primary_category: primaryCategories[0]?.name || "",
      subcategory: "",
      keyword_expression: "",
      aliasesText: "",
      fallbackText: "",
      priority: 100,
      defaultSlaDays: 15,
      default_department_id: "",
      active: true,
    });
  };

  const openEditRule = (r: any) => {
    setEditingRule({
      id: r.id,
      primary_category_id: r.primary_category_id,
      primary_category: r.primary_category,
      subcategory: r.subcategory,
      keyword_expression: r.keyword_expression || "",
      aliasesText: Array.isArray(r.aliases) ? r.aliases.join("\n") : "",
      fallbackText: Array.isArray(r.fallback_keywords) ? r.fallback_keywords.join(", ") : "",
      priority: r.priority ?? 100,
      defaultSlaDays: r.defaultSlaDays ?? 15,
      default_department_id: r.default_department_id || "",
      active: r.active !== false,
    });
  };

  const saveRule = async () => {
    if (!editingRule?.subcategory?.trim()) {
      toast.error(isEn ? "Subcategory name required" : "उपवर्गवारीचे नाव आवश्यक");
      return;
    }
    setSavingRule(true);
    try {
      const payload = {
        primary_category_id: editingRule.primary_category_id,
        primary_category: editingRule.primary_category,
        subcategory: editingRule.subcategory.trim(),
        keyword_expression: editingRule.keyword_expression,
        aliases: String(editingRule.aliasesText || "")
          .split(/\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        fallback_keywords: String(editingRule.fallbackText || "")
          .split(/,/)
          .map((s) => s.trim())
          .filter(Boolean),
        priority: Number(editingRule.priority) || 100,
        defaultSlaDays: Number(editingRule.defaultSlaDays) || 15,
        default_department_id:
          editingRule.default_department_id && editingRule.default_department_id !== "none"
            ? editingRule.default_department_id
            : null,
        active: editingRule.active,
      };
      if (editingRule.id) {
        await apiClient.put(`/masters/category-rules/${editingRule.id}`, payload);
      } else {
        await apiClient.post("/masters/category-rules", payload);
      }
      toast.success(isEn ? "Rule saved" : "नियम जतन झाला");
      setEditingRule(null);
      await fetchCategoryRules();
    } catch {
      toast.error(isEn ? "Failed to save rule" : "नियम जतन अयशस्वी");
    } finally {
      setSavingRule(false);
    }
  };

  const deleteRule = async (id: string) => {
    try {
      await apiClient.delete(`/masters/category-rules/${id}`);
      toast.success(isEn ? "Rule deleted" : "नियम हटवला");
      await fetchCategoryRules();
    } catch {
      toast.error("Failed to delete rule");
    }
  };

  const runLiveRuleTest = async () => {
    if (!testSubject.trim()) return;
    try {
      const res = await apiClient.post("/masters/category-rules/test", { subject: testSubject });
      if (res.data?.success) setTestResult(res.data.data);
    } catch {
      toast.error("Test failed");
    }
  };

  const saveProfileModal = async () => {
    if (!editingProfile?.name?.trim()) return;
    try {
      let mappings = {};
      try {
        mappings = editingProfile.mappingsJson ? JSON.parse(editingProfile.mappingsJson) : {};
      } catch {
        toast.error("Invalid JSON in column mappings");
        return;
      }
      const payload = {
        name: editingProfile.name.trim(),
        description: editingProfile.description || "",
        column_mappings: mappings,
        auto_classify: editingProfile.auto_classify,
        auto_register_officers: editingProfile.auto_register_officers,
        notify_sender_on_new: editingProfile.notify_sender_on_new,
        notify_sender_on_update: editingProfile.notify_sender_on_update,
        notify_officer_mode: editingProfile.notify_officer_mode,
        is_default: editingProfile.is_default,
      };
      if (editingProfile.id) {
        await apiClient.put(`/admin/upload-profiles/${editingProfile.id}`, payload);
      } else {
        await apiClient.post("/admin/upload-profiles", payload);
      }
      toast.success(isEn ? "Upload profile saved" : "अपलोड प्रोफाइल जतन झाले");
      setProfileDialogOpen(false);
      await fetchProfiles();
    } catch {
      toast.error("Failed to save profile");
    }
  };

  const localFiltered = useMemo(() => {
    if (!result || result.serverPaginated) return [];
    const q = search.trim().toLowerCase();
    return result.rows.filter((p) => {
      if (filter === "new" && p.recordType !== "new") return false;
      if (filter === "update" && p.recordType !== "update") return false;
      if (filter === "movement" && !p.movementFields.length) return false;
      if (filter === "error" && !p.errors.length) return false;
      if (filter === "warning" && !p.warnings.length) return false;
      if (filter === "unclassified" && p.row.classificationMethod !== "UNCLASSIFIED") return false;
      if (!q) return true;
      return (
        p.row.computerNumber.toLowerCase().includes(q) ||
        p.row.subject.toLowerCase().includes(q) ||
        p.row.senderName.toLowerCase().includes(q) ||
        p.row.currentlyWithName.toLowerCase().includes(q) ||
        (p.row.primaryCategory || "").toLowerCase().includes(q) ||
        (p.row.subcategory || "").toLowerCase().includes(q)
      );
    });
  }, [result, filter, search]);

  const totalPreviewCount = result?.serverPaginated ? serverTotal : localFiltered.length;
  const pages = Math.max(1, Math.ceil(totalPreviewCount / pageSize));
  const rows = result?.serverPaginated ? serverRows : localFiltered.slice((page - 1) * pageSize, page * pageSize);

  const filteredRules = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    if (!q) return catRules;
    return catRules.filter((r) =>
      String(r.primary_category_id || "").toLowerCase().includes(q) ||
      String(r.primary_category || "").toLowerCase().includes(q) ||
      String(r.subcategory || "").toLowerCase().includes(q) ||
      String(r.keyword_expression || "").toLowerCase().includes(q)
    );
  }, [catRules, ruleSearch]);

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
  const apiBase = apiClient.defaults.baseURL || "http://localhost:5080/api/v1";

  return (
    <>
      <PageHeader
        title={t("upload.title")}
        subtitle={t("upload.subtitle")}
        breadcrumbs={[
          { label: t("upload.breadcrumbSystem") },
          { label: t("upload.breadcrumbAdmin"), href: "/admin" },
          { label: t("upload.breadcrumbUpload") },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => window.open(`${apiBase}/admin/letter-template`, "_blank")}
            >
              <Download className="size-3.5" /> {isEn ? "Sample Template" : "नमुना एक्सेल"}
            </Button>
            {result && (
              <Button
                size="sm"
                variant="outline"
                className="gap-1"
                onClick={() =>
                  uploadId
                    ? window.open(`${apiBase}/admin/upload-errors/${encodeURIComponent(uploadId)}`, "_blank")
                    : download(`${uploadId || "upload"}-errors.csv`, errorReportCsv(result))
                }
              >
                <Download className="size-3.5" /> {t("upload.errorReport")}
              </Button>
            )}
          </div>
        }
      />

      <div className="space-y-3 p-4 sm:p-6">
        {/* Upload Profile & Notification Preferences */}
        <SectionCard
          title={isEn ? "Upload Profile & Notification Rules" : "अपलोड प्रोफाइल व सूचना सेटिंग्ज"}
          description={isEn ? "Configure column mapping profile and SMS/Email/In-App triggers for this import" : "स्तंभ मॅपिंग प्रोफाइल तसेच प्रेषक आणि अधिकाऱ्यांना पाठवायच्या सूचना सेट करा"}
          actions={
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1 text-xs"
              onClick={() => {
                const cur = profiles.find((p) => p.id === selectedProfileId);
                setEditingProfile(
                  cur
                    ? { ...cur, mappingsJson: JSON.stringify(cur.column_mappings || {}, null, 2) }
                    : {
                        id: null,
                        name: "",
                        description: "",
                        mappingsJson: '{\n  "customheader": "subject"\n}',
                        auto_classify: true,
                        auto_register_officers: true,
                        notify_sender_on_new: false,
                        notify_sender_on_update: false,
                        notify_officer_mode: "DIGEST",
                        is_default: false,
                      }
                );
                setProfileDialogOpen(true);
              }}
            >
              <Settings2 className="size-3.5" /> {isEn ? "Configure Profile" : "प्रोफाइल सेटिंग्ज"}
            </Button>
          }
        >
          <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label className="mb-1 block text-[11px] text-muted-foreground">{isEn ? "Upload Profile" : "अपलोड प्रोफाइल"}</Label>
              <Select
                value={selectedProfileId}
                onValueChange={(v) => {
                  setSelectedProfileId(v);
                  const found = profiles.find((p) => p.id === v);
                  if (found) {
                    setNotifySenderNew(Boolean(found.notify_sender_on_new));
                    setNotifySenderUpdate(Boolean(found.notify_sender_on_update));
                    setNotifyOfficerMode(found.notify_officer_mode || "DIGEST");
                  }
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Standard eOffice" />
                </SelectTrigger>
                <SelectContent>
                  {profiles.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1 block text-[11px] text-muted-foreground">{isEn ? "Officer Notification Mode" : "अधिकारी सूचना पद्धत"}</Label>
              <Select value={notifyOfficerMode} onValueChange={(v: any) => setNotifyOfficerMode(v)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DIGEST">{isEn ? "Consolidated Digest (Recommended)" : "एकत्रित दैनिक सारांश (Digest)"}</SelectItem>
                  <SelectItem value="PER_LETTER">{isEn ? "Per Letter Alert" : "प्रत्येक पत्रासाठी स्वतंत्र"}</SelectItem>
                  <SelectItem value="NONE">{isEn ? "Disabled for Upload" : "बंद ठेवा"}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2">
                <Switch checked={notifySenderNew} onCheckedChange={setNotifySenderNew} />
                <span>{isEn ? "SMS/Email Sender on New" : "नवीन पत्रावर प्रेषकाला SMS"}</span>
              </label>
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2">
                <Switch checked={notifySenderUpdate} onCheckedChange={setNotifySenderUpdate} />
                <span>{isEn ? "SMS/Email Sender on Update/Close" : "कार्यवाही/बंद झाल्यावर प्रेषकाला SMS"}</span>
              </label>
            </div>
          </div>
        </SectionCard>

        {/* Latest sync summary */}
        <SectionCard title={t("upload.lastSyncTitle")} description={t("upload.lastSyncDesc")}>
          {lastBatch ? (
            <dl className="grid gap-2 text-xs sm:grid-cols-4">
              <Field label={t("upload.dateTime")} value={new Date(lastBatch.uploaded_at || lastBatch.createdAt || "").toLocaleString(isEn ? "en-IN" : "mr-IN")} />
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
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void accept(f);
              }}
              className={`flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed px-4 py-10 text-center transition-colors disabled:opacity-50 ${dragging ? "border-primary bg-primary/[0.06]" : "border-border bg-muted/30 hover:border-primary/40"}`}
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
                      <SelectTrigger className="h-8 w-44 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {sheetNames.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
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
                        ? `${result.totals.valid} ${t("upload.validRows")} / ${result.totals.total} ${t("upload.totalRows")}`
                        : file.name}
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
            <SectionCard title={t("upload.sourceFileInfoTitle")}>
              <dl className="grid gap-2 text-xs sm:grid-cols-3 lg:grid-cols-4">
                <Field label={t("upload.fileName")} value={file?.name || fixMojibake(result.file.fileName)} />
                <Field label={t("upload.fileSize")} value={fmtSize(result.file.fileSize)} />
                <Field label={t("upload.sheet")} value={result.file.sheetName} />
                <Field label={t("upload.headerRow")} value={`${t("upload.rowLabel")} ${result.file.headerRow}`} />
                <Field label={t("upload.sourcePeriod")} value={result.file.sourcePeriod || "—"} />
                <Field label={t("upload.checksum")} value={result.file.checksum} />
                <Field label={t("upload.unknownColumns")} value={result.file.unknownColumns.length ? result.file.unknownColumns.join(", ") : t("upload.none")} />
                <Field label={t("upload.uploadId")} value={uploadId} />
              </dl>
              {result.repeatedFile && (
                <p className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {t("upload.repeatedFileWarning")}
                </p>
              )}
            </SectionCard>

            <div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-7">
              <Kpi label={t("upload.kpiTotal")} value={result.totals.total} />
              <Kpi label={t("upload.kpiValid")} value={result.totals.valid} tone="ok" />
              <Kpi label={t("upload.kpiInvalid")} value={result.totals.invalid} tone="bad" />
              <Kpi label={t("upload.kpiDuplicate")} value={result.totals.duplicate} tone="bad" />
              <Kpi label={t("upload.kpiNew")} value={result.totals.newRecords} />
              <Kpi label={t("upload.kpiUpdated")} value={result.totals.updates} />
              <Kpi label={isEn ? "Classified" : "वर्गीकृत"} value={result.totals.classified ?? 0} tone="ok" />
            </div>

            <SectionCard
              title={t("upload.previewTitle")}
              description={
                result.serverPaginated
                  ? (isEn ? "Server-paginated preview for large dataset — assign categories inline before commit" : "मोठ्या डेटासेटसाठी सर्व्हर-पेजिनेटेड पूर्वावलोकन — आयात करण्यापूर्वी वर्गवारी दुरुस्त करू शकता")
                  : t("upload.previewDesc")
              }
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  <Input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder={t("upload.searchPlaceholder")}
                    className="h-8 w-52 text-xs"
                  />
                  {filters.map((f) => (
                    <Button
                      key={f.key}
                      size="sm"
                      variant={filter === f.key ? "default" : "outline"}
                      className="h-8 px-2 text-[11px]"
                      onClick={() => { setFilter(f.key); setPage(1); }}
                    >
                      {f.label}
                    </Button>
                  ))}
                </div>
              }
            >
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[1060px] text-[13px]">
                  <thead className="bg-muted/60 text-left text-[11px] uppercase text-muted-foreground">
                    <tr>
                      <th className="px-2.5 py-2 font-semibold">{t("upload.colRow")}</th>
                      <th className="px-2.5 py-2 font-semibold">{t("upload.colComputerNumber")}</th>
                      <th className="px-2.5 py-2 font-semibold">{t("upload.colSubject")}</th>
                      <th className="px-2.5 py-2 font-semibold">{isEn ? "Category Assignment" : "वर्गवारी (Override)"}</th>
                      <th className="px-2.5 py-2 font-semibold">{t("upload.colSender")}</th>
                      <th className="px-2.5 py-2 font-semibold">{t("upload.colCurrentlyWith")}</th>
                      <th className="px-2.5 py-2 font-semibold">{t("upload.colStatus")}</th>
                      <th className="px-2.5 py-2 font-semibold">{t("upload.colType")}</th>
                      <th className="px-2.5 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((p) => (
                      <tr key={`${p.row.sourceRowNumber}-${p.row.computerNumber}`} className="border-t border-border">
                        <td className="px-2.5 py-2 tabular-nums">{p.row.sourceRowNumber}</td>
                        <td className="px-2.5 py-2 font-medium font-mono text-xs">{p.row.computerNumber || "—"}</td>
                        <td className="max-w-[260px] truncate px-2.5 py-2 text-xs">{p.row.subject}</td>
                        <td className="px-2.5 py-2 min-w-[200px]">
                          <Select
                            value={p.row.subcategoryId || "unclassified"}
                            onValueChange={(v) => {
                              if (v !== "unclassified") void handleOverrideStagedCategory(p.row.computerNumber, v);
                            }}
                          >
                            <SelectTrigger className="h-7 text-[11px]">
                              <SelectValue>
                                {p.row.primaryCategory
                                  ? `${p.row.primaryCategoryId} · ${p.row.subcategory || p.row.primaryCategory}`
                                  : (isEn ? "Unclassified" : "अवर्गीकृत")}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="unclassified">{isEn ? "Unclassified" : "अवर्गीकृत"}</SelectItem>
                              {catRules.map((r) => (
                                <SelectItem key={r.id} value={r.id}>
                                  {r.primary_category_id} · {r.subcategory}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="max-w-[180px] px-2.5 py-2 text-xs">
                          <span className="font-medium block truncate">{p.row.senderName || "—"}</span>
                          {p.row.senderMobile && p.row.senderMobile !== "Not Available" && (
                            <span className="font-mono text-[10px] text-emerald-600 block">{p.row.senderMobile}</span>
                          )}
                        </td>
                        <td className="max-w-[180px] px-2.5 py-2 text-xs">
                          <span className="font-medium block truncate">{p.row.currentlyWithName || "—"}</span>
                          {p.row.currentlyWithDepartment && (
                            <span className="text-[10px] text-muted-foreground block truncate">{p.row.currentlyWithDepartment}</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2 text-xs">{p.row.status || "—"}</td>
                        <td className="px-2.5 py-2"><RecordBadge p={p} /></td>
                        <td className="px-2.5 py-2 text-right">
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => setDetail(p)}>
                            {t("upload.detailsBtn")}
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {!rows.length && (
                      <tr>
                        <td colSpan={9} className="px-2.5 py-6 text-center text-xs text-muted-foreground">
                          {t("upload.noRowsMatching")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {totalPreviewCount} {t("upload.totalRows")} · {t("upload.page")} {page}/{pages}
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

            <SectionCard title={t("upload.importActionTitle")} description={t("upload.importActionDesc")}>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" disabled={!mayCommit || stage === "committing" || stage === "completed" || !result.totals.valid} onClick={() => setConfirmOpen(true)}>
                  {t("upload.confirmImportBtn")}
                </Button>
                <Button size="sm" variant="outline" onClick={reset}>{t("upload.cancelBtn")}</Button>
                {stage === "completed" && (
                  <span className="flex items-center gap-1 text-xs text-emerald-600">
                    <CheckCircle2 className="size-3.5" /> {t("upload.importSuccess")} — {uploadId}
                  </span>
                )}
              </div>
            </SectionCard>
          </>
        )}

        {/* Configurable Category & Subcategory Rule Studio */}
        <SectionCard
          title={isEn ? "Category & Subcategory Rule Studio (Unified Master)" : "वर्गवारी व उपवर्गवारी कीवर्ड स्टुडिओ"}
          description={
            isEn
              ? `${catRules.length} rules active · ${unclassifiedDbCount} unclassified letters in repository`
              : `एकूण ${catRules.length} नियम · ${unclassifiedDbCount} अवर्गीकृत पत्रे`
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={masterInputRef}
                type="file"
                accept=".xlsx"
                className="hidden"
                onChange={(e) => {
                  const mf = e.target.files?.[0];
                  if (mf) void handleCategoryMasterUpload(mf);
                  e.target.value = "";
                }}
              />
              <Input
                value={ruleSearch}
                onChange={(e) => setRuleSearch(e.target.value)}
                placeholder={isEn ? "Search category or keyword..." : "वर्गवारी किंवा कीवर्ड शोधा..."}
                className="h-8 w-48 text-xs"
              />
              <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={() => setTestOpen(true)}>
                <FlaskConical className="size-3.5" /> {isEn ? "Test Subject" : "नियम तपासा"}
              </Button>
              <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={openNewRule}>
                <Plus className="size-3.5" /> {isEn ? "Add Rule" : "नवीन नियम"}
              </Button>
              <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" disabled={uploadingMaster} onClick={() => masterInputRef.current?.click()}>
                {uploadingMaster ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                {isEn ? "Upload Master Excel" : "Master Excel"}
              </Button>
              <Button size="sm" className="h-8 gap-1 text-xs" disabled={reclassifying} onClick={() => void handleReclassifyAll(false)}>
                {reclassifying ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                {isEn ? "Re-classify All" : "पुन्हा वर्गीकृत करा"}
              </Button>
            </div>
          }
        >
          <div className="overflow-x-auto max-h-96 rounded-lg border border-border">
            <table className="w-full min-w-[960px] text-[12px]">
              <thead className="sticky top-0 bg-muted/95 text-left text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-2 font-semibold">Sr.</th>
                  <th className="px-2.5 py-2 font-semibold">PC ID</th>
                  <th className="px-2.5 py-2 font-semibold">{isEn ? "Primary Category" : "मुख्य वर्गवारी"}</th>
                  <th className="px-2.5 py-2 font-semibold">{isEn ? "Subcategory" : "उपवर्गवारी"}</th>
                  <th className="px-2.5 py-2 font-semibold">{isEn ? "Keyword Rule" : "कीवर्ड नियम"}</th>
                  <th className="px-2.5 py-2 font-semibold">Priority / SLA</th>
                  <th className="px-2.5 py-2 text-right font-semibold">{isEn ? "Letters" : "पत्रे"}</th>
                  <th className="px-2.5 py-2 text-right font-semibold">{isEn ? "Action" : "कृती"}</th>
                </tr>
              </thead>
              <tbody>
                {filteredRules.map((r) => (
                  <tr key={r.id} className={`border-t border-border ${!r.active ? "opacity-50" : ""}`}>
                    <td className="px-2.5 py-1.5 tabular-nums text-muted-foreground">{r.sr_no}</td>
                    <td className="px-2.5 py-1.5 font-mono font-semibold text-primary">{r.primary_category_id}</td>
                    <td className="px-2.5 py-1.5 font-medium">{r.primary_category}</td>
                    <td className="px-2.5 py-1.5">{r.subcategory}</td>
                    <td className="px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground max-w-[240px] truncate">{r.keyword_expression || "—"}</td>
                    <td className="px-2.5 py-1.5 font-mono text-[11px]">{r.priority} / {r.defaultSlaDays}d</td>
                    <td className="px-2.5 py-1.5 text-right tabular-nums font-medium">{r.letterCount ?? 0}</td>
                    <td className="px-2.5 py-1.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[11px]" onClick={() => openEditRule(r)}>
                          <Edit3 className="size-3" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[11px] text-destructive" onClick={() => void deleteRule(r.id)}>
                          <Trash2 className="size-3" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!filteredRules.length && (
                  <tr>
                    <td colSpan={8} className="px-2.5 py-6 text-center text-xs text-muted-foreground">
                      {loadingRules ? <Loader2 className="mx-auto size-4 animate-spin" /> : <Tags className="mx-auto size-4" />}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>

        {/* Recent upload history */}
        <SectionCard title={t("upload.recentHistoryTitle")} description={t("upload.recentHistoryDesc")}>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[1040px] text-[13px]">
              <thead className="bg-muted/60 text-left text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-2 font-semibold">{t("upload.historyColUploadId")}</th>
                  <th className="px-2.5 py-2 font-semibold">{t("upload.historyColDate")}</th>
                  <th className="px-2.5 py-2 font-semibold">{t("upload.historyColFile")}</th>
                  <th className="px-2.5 py-2 font-semibold">{t("upload.historyColTotal")}</th>
                  <th className="px-2.5 py-2 font-semibold">{t("upload.historyColAccepted")}</th>
                  <th className="px-2.5 py-2 font-semibold">{t("upload.historyColNew")}</th>
                  <th className="px-2.5 py-2 font-semibold">{t("upload.historyColUpdated")}</th>
                  <th className="px-2.5 py-2 font-semibold">{t("upload.historyColMovement")}</th>
                  <th className="px-2.5 py-2 font-semibold">{t("upload.historyColStatus")}</th>
                  <th className="px-2.5 py-2 text-right font-semibold">{isEn ? "Errors CSV" : "त्रुटी अहवाल"}</th>
                </tr>
              </thead>
              <tbody>
                {uploadHistory.slice(0, 15).map((b) => (
                  <tr key={b.id || b.upload_id} className="border-t border-border">
                    <td className="px-2.5 py-2 font-medium font-mono text-xs">{b.upload_id || b.id}</td>
                    <td className="whitespace-nowrap px-2.5 py-2 text-xs">{new Date(b.uploaded_at || b.createdAt || "").toLocaleString(isEn ? "en-IN" : "mr-IN")}</td>
                    <td className="max-w-[200px] truncate px-2.5 py-2 text-xs">{fixMojibake(b.file_name)}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.total_rows ?? 0}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.accepted_count ?? 0}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.new_record_count ?? 0}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.updated_record_count ?? 0}</td>
                    <td className="px-2.5 py-2 tabular-nums">{b.movement_count ?? 0}</td>
                    <td className="px-2.5 py-2">
                      <Badge variant={b.status === "Committed" ? "default" : b.status === "Failed" ? "destructive" : "secondary"}>
                        {b.status || "Committed"}
                      </Badge>
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 text-[11px]"
                        onClick={() => window.open(`${apiBase}/admin/upload-errors/${encodeURIComponent(b.upload_id)}`, "_blank")}
                      >
                        <Download className="size-3" /> CSV
                      </Button>
                    </td>
                  </tr>
                ))}
                {!uploadHistory.length && (
                  <tr>
                    <td colSpan={10} className="px-2.5 py-6 text-center text-xs text-muted-foreground">
                      {loadingHistory ? <Loader2 className="mx-auto size-4 animate-spin" /> : <History className="mx-auto size-4" />}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      {/* Row detail dialog */}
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
                <Field label="Primary Category" value={detail.row.primaryCategory ? `${detail.row.primaryCategoryId} · ${detail.row.primaryCategory}` : "Unclassified"} />
                <Field label="Subcategory" value={detail.row.subcategory || "—"} />
                <Field label="Matched Keywords" value={detail.row.matchedKeywords?.length ? `${detail.row.matchedKeywords.join(", ")} (${detail.row.classificationMethod})` : "—"} />
                <Field label="Status" value={detail.row.status} />
                <Field label="Sender Name" value={detail.row.senderName || "—"} />
                <Field label="Sender Address" value={detail.row.senderAddress || "—"} />
                <Field label="Sender Mobile Number" value={detail.row.senderMobile || "Not Available"} />
                <Field label="Sender Email" value={detail.row.senderEmail || "Not Available"} />
                <Field label="Sent To Name" value={detail.row.sentToName || "—"} />
                <Field label="Sent To Department" value={detail.row.sentToDepartment || "—"} />
                <Field label="Currently With Name" value={detail.row.currentlyWithName || "—"} />
                <Field label="Currently With Department" value={detail.row.currentlyWithDepartment || "—"} />
                <Field label="Current File Number" value={detail.row.currentFileNumber} />
                <Field label="Action Taken By Department" value={detail.row.actionTakenByDepartment} />
              </dl>
              {[...detail.errors, ...detail.warnings].map((e) => (
                <p key={e.id} className={`flex items-start gap-2 rounded-lg border p-2 ${e.severity === "error" ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-400"}`}>
                  {e.severity === "error" ? <CircleAlert className="mt-0.5 size-3.5 shrink-0" /> : <Info className="mt-0.5 size-3.5 shrink-0" />}
                  <span><b>{e.field}:</b> {e.message}</span>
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
                (isEn
                  ? `${result.totals.valid} valid rows will be committed — ${result.totals.newRecords} new, ${result.totals.updates} updated, ${result.totals.movements} movements. Officer mode: ${notifyOfficerMode}.`
                  : `${result.totals.valid} वैध rows मास्टर भांडारात नोंदवल्या जातील — ${result.totals.newRecords} नवीन, ${result.totals.updates} अद्ययावत, ${result.totals.movements} हालचाल नोंदी.`)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setConfirmOpen(false)}>{t("upload.dialogNo")}</Button>
            <Button size="sm" onClick={commit}>{t("upload.dialogYes")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rule Add/Edit Modal */}
      <Dialog open={Boolean(editingRule)} onOpenChange={(o) => !o && setEditingRule(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm">{editingRule?.id ? (isEn ? "Edit Category Rule" : "वर्गवारी नियम संपादित करा") : (isEn ? "Add Category Rule" : "नवीन वर्गवारी नियम")}</DialogTitle>
            <DialogDescription className="text-xs">Use + for AND, / for OR, and comma for keyword lists.</DialogDescription>
          </DialogHeader>
          {editingRule && (
            <div className="space-y-3 text-xs">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <Label className="mb-1 block text-[11px]">Primary Category ID</Label>
                  <Input value={editingRule.primary_category_id} onChange={(e) => setEditingRule({ ...editingRule, primary_category_id: e.target.value })} className="h-8 font-mono text-xs" />
                </div>
                <div>
                  <Label className="mb-1 block text-[11px]">Primary Category Name</Label>
                  <Input value={editingRule.primary_category} onChange={(e) => setEditingRule({ ...editingRule, primary_category: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <Label className="mb-1 block text-[11px]">Subcategory Name</Label>
                  <Input value={editingRule.subcategory} onChange={(e) => setEditingRule({ ...editingRule, subcategory: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <Label className="mb-1 block text-[11px]">Keyword Expression (+ = AND, / = OR)</Label>
                  <Input value={editingRule.keyword_expression} onChange={(e) => setEditingRule({ ...editingRule, keyword_expression: e.target.value })} className="h-8 font-mono text-xs" />
                </div>
                <div>
                  <Label className="mb-1 block text-[11px]">Priority (higher wins)</Label>
                  <Input type="number" value={editingRule.priority} onChange={(e) => setEditingRule({ ...editingRule, priority: e.target.value })} className="h-8 text-xs" />
                </div>
                <div>
                  <Label className="mb-1 block text-[11px]">Default SLA Days</Label>
                  <Input type="number" value={editingRule.defaultSlaDays} onChange={(e) => setEditingRule({ ...editingRule, defaultSlaDays: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <Label className="mb-1 block text-[11px]">Default Routing Department</Label>
                  <Select value={editingRule.default_department_id || "none"} onValueChange={(v) => setEditingRule({ ...editingRule, default_department_id: v })}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">—</SelectItem>
                      {departments.map((d) => (<SelectItem key={d.id} value={d.id}>{d.nameMr}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label className="mb-1 block text-[11px]">Custom Stem Aliases (one per line: term =&gt; variant1, variant2)</Label>
                <Textarea rows={2} value={editingRule.aliasesText} onChange={(e) => setEditingRule({ ...editingRule, aliasesText: e.target.value })} className="font-mono text-xs" />
              </div>
              <div>
                <Label className="mb-1 block text-[11px]">Fallback Keywords (comma-separated)</Label>
                <Input value={editingRule.fallbackText} onChange={(e) => setEditingRule({ ...editingRule, fallbackText: e.target.value })} className="h-8 font-mono text-xs" />
              </div>
              <label className="flex items-center gap-2">
                <Switch checked={editingRule.active} onCheckedChange={(v) => setEditingRule({ ...editingRule, active: v })} />
                <span>Rule Active</span>
              </label>
            </div>
          )}
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setEditingRule(null)}>Cancel</Button>
            <Button size="sm" disabled={savingRule} onClick={saveRule}>Save Rule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Live Rule Simulator Modal */}
      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm">{isEn ? "Live Rule Simulator" : "थेट कीवर्ड नियम चाचणी"}</DialogTitle>
            <DialogDescription className="text-xs">Paste any Marathi/English letter subject to inspect how the rules classify it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <Textarea
              rows={3}
              value={testSubject}
              onChange={(e) => setTestSubject(e.target.value)}
              placeholder="उदा. मौजे हरिपूर येथील विकास कामांना 2515 अंतर्गत निधी मंजूर होणेबाबत..."
              className="text-xs"
            />
            <Button size="sm" onClick={runLiveRuleTest} className="gap-1.5">
              <FlaskConical className="size-3.5" /> {isEn ? "Run Classification Test" : "चाचणी चालवा"}
            </Button>
            {testResult && (
              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    {testResult.result.primaryCategoryId
                      ? `${testResult.result.primaryCategoryId} · ${testResult.result.primaryCategory} → ${testResult.result.subcategory}`
                      : "Unclassified"}
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    {testResult.result.method} ({Math.round((testResult.result.confidence || 0) * 100)}%)
                  </Badge>
                </div>
                {testResult.result.matchedKeywords?.length > 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    Matched: <span className="font-mono">{testResult.result.matchedKeywords.join(", ")}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Profile Config Modal */}
      <Dialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm">{isEn ? "Configure Upload Profile" : "अपलोड प्रोफाइल कॉन्फिगरेशन"}</DialogTitle>
            <DialogDescription className="text-xs">Customize header mappings and default notification behavior for Excel imports.</DialogDescription>
          </DialogHeader>
          {editingProfile && (
            <div className="space-y-3 text-xs">
              <div>
                <Label className="mb-1 block text-[11px]">Profile Name</Label>
                <Input value={editingProfile.name} onChange={(e) => setEditingProfile({ ...editingProfile, name: e.target.value })} className="h-8 text-xs" />
              </div>
              <div>
                <Label className="mb-1 block text-[11px]">Custom Header Mappings (JSON)</Label>
                <Textarea rows={4} value={editingProfile.mappingsJson} onChange={(e) => setEditingProfile({ ...editingProfile, mappingsJson: e.target.value })} className="font-mono text-xs" />
              </div>
              <div className="grid gap-2 sm:grid-cols-2 rounded-lg border border-border bg-muted/30 p-3">
                <label className="flex items-center gap-2">
                  <Switch checked={editingProfile.auto_classify} onCheckedChange={(v) => setEditingProfile({ ...editingProfile, auto_classify: v })} />
                  <span>Auto-Classify Letters</span>
                </label>
                <label className="flex items-center gap-2">
                  <Switch checked={editingProfile.auto_register_officers} onCheckedChange={(v) => setEditingProfile({ ...editingProfile, auto_register_officers: v })} />
                  <span>Auto-Register Officers</span>
                </label>
                <label className="flex items-center gap-2">
                  <Switch checked={editingProfile.notify_sender_on_new} onCheckedChange={(v) => setEditingProfile({ ...editingProfile, notify_sender_on_new: v })} />
                  <span>Notify Sender (New)</span>
                </label>
                <label className="flex items-center gap-2">
                  <Switch checked={editingProfile.notify_sender_on_update} onCheckedChange={(v) => setEditingProfile({ ...editingProfile, notify_sender_on_update: v })} />
                  <span>Notify Sender (Update)</span>
                </label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setProfileDialogOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={saveProfileModal}>Save Profile</Button>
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
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${tone === "ok" ? "text-emerald-600" : tone === "bad" ? "text-destructive" : ""}`}>
        {value}
      </p>
    </div>
  );
}

function RecordBadge({ p }: { p: PreviewRow }) {
  const { language } = useTranslation();
  if (p.errors.length) return <Badge variant="destructive">{p.recordType === "duplicate" ? (language === "mr" ? "डुप्लिकेट" : "Duplicate") : (language === "mr" ? "अवैध" : "Invalid")}</Badge>;
  if (p.recordType === "duplicate") return <Badge variant="outline" className="border-dashed text-muted-foreground">{language === "mr" ? "डुप्लिकेट" : "Duplicate"}</Badge>;
  if (p.movementFields.length) return <Badge className="bg-amber-500 text-white hover:bg-amber-500">{language === "mr" ? "हालचाल" : "Movement"}</Badge>;
  if (p.recordType === "new") return <Badge>{language === "mr" ? "नवीन" : "New"}</Badge>;
  return <Badge variant="secondary">{language === "mr" ? "अद्ययावत" : "Update"}</Badge>;
}
