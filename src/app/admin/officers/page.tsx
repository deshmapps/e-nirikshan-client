"use client";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Edit3, Loader2, Mail, Phone, Plus, Search, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KpiCard, PageHeader, SectionCard } from "@/components/en/primitives";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";

export default function OfficersDirectoryPage() {
  const { language } = useTranslation();
  const isEn = language === "en";

  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ totalOfficers: 0, missingContact: 0, withContact: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [needsContact, setNeedsContact] = useState(false);
  const [departmentId, setDepartmentId] = useState("all");
  const [page, setPage] = useState(1);

  const [departments, setDepartments] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  const [editing, setEditing] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/officers/directory", {
        params: { search, needsContact, departmentId, page, pageSize: 25 },
      });
      if (res.data?.success && res.data.data) {
        setRows(res.data.data.rows || []);
        setTotal(res.data.data.total || 0);
        if (res.data.data.summary) setSummary(res.data.data.summary);
      }
    } catch {
      toast.error(isEn ? "Failed to load officers directory" : "अधिकारी निर्देशिका लोड करण्यात त्रुटी");
    } finally {
      setLoading(false);
    }
  }, [search, needsContact, departmentId, page, isEn]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    Promise.all([apiClient.get("/masters"), apiClient.get("/users")])
      .then(([mRes, uRes]) => {
        if (mRes.data?.success && mRes.data.data?.departments) setDepartments(mRes.data.data.departments);
        if (uRes.data?.success && Array.isArray(uRes.data.data)) setUsers(uRes.data.data);
      })
      .catch(() => {});
  }, []);

  const openNew = () => {
    setEditing({
      id: null,
      name: "",
      eoffice_code: "",
      designation: "",
      department_name: "",
      department_id: "",
      mobile: "",
      email: "",
      user_id: "",
      notify_sms: true,
      notify_email: true,
      notify_in_app: true,
    });
  };

  const openEdit = (row: any) => {
    setEditing({
      id: row.id,
      name: row.name || "",
      eoffice_code: row.eoffice_code || "",
      designation: row.designation || "",
      department_name: row.department_name || "",
      department_id: row.department_id || "",
      mobile: row.mobile || "",
      email: row.email || "",
      user_id: row.user_id || "",
      notify_sms: row.notify_sms !== false,
      notify_email: row.notify_email !== false,
      notify_in_app: row.notify_in_app !== false,
    });
  };

  const save = async () => {
    if (!editing?.name?.trim()) {
      toast.error(isEn ? "Officer name is required" : "अधिकाऱ्याचे नाव आवश्यक आहे");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...editing,
        department_id: editing.department_id && editing.department_id !== "none" ? editing.department_id : null,
        user_id: editing.user_id && editing.user_id !== "none" ? editing.user_id : null,
      };
      if (editing.id) {
        await apiClient.put(`/officers/directory/${editing.id}`, payload);
      } else {
        await apiClient.post("/officers/directory", payload);
      }
      toast.success(isEn ? "Officer directory updated" : "अधिकारी तपशील जतन झाला");
      setEditing(null);
      await load();
    } catch {
      toast.error(isEn ? "Failed to save officer" : "अधिकारी जतन अयशस्वी");
    } finally {
      setSaving(false);
    }
  };

  const pages = Math.max(1, Math.ceil(total / 25));

  return (
    <>
      <PageHeader
        title={isEn ? "Officer Directory (eOffice Synced)" : "अधिकारी निर्देशिका (Officer Directory)"}
        subtitle={
          isEn
            ? "Auto-discovered officers from eOffice uploads — configure mobile, email, and user accounts for letter alerts"
            : "eOffice अपलोडमधून स्वयंचलितपणे नोंदवलेले अधिकारी — SMS/Email सूचनांसाठी संपर्क तपशील सेट करा"
        }
        breadcrumbs={[
          { label: isEn ? "Home" : "मुख्यपृष्ठ", href: "/dashboard" },
          { label: isEn ? "Admin" : "प्रशासन", href: "/admin" },
          { label: isEn ? "Officer Directory" : "अधिकारी निर्देशिका" },
        ]}
        actions={
          <Button size="sm" className="gap-1.5" onClick={openNew}>
            <Plus className="size-3.5" /> {isEn ? "Add Officer" : "नवीन अधिकारी"}
          </Button>
        }
      />

      <div className="space-y-4 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <KpiCard label={isEn ? "Total Officers" : "एकूण अधिकारी"} value={summary.totalOfficers} icon={<Users className="size-4" />} tone="primary" />
          <KpiCard label={isEn ? "With Contact Info" : "संपर्क उपलब्ध"} value={summary.withContact} icon={<CheckCircle2 className="size-4" />} tone="success" />
          <KpiCard label={isEn ? "Needs Contact Info" : "संपर्क माहिती अपूर्ण"} value={summary.missingContact} icon={<Phone className="size-4" />} tone="warning" />
        </div>

        <SectionCard
          title={isEn ? "Officers List" : "अधिकारी यादी"}
          description={`${total} ${isEn ? "officers found" : "अधिकारी आढळले"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2 size-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder={isEn ? "Search name, code, mobile..." : "नाव, कोड किंवा मोबाईल शोधा..."}
                  className="h-8 w-52 pl-8 text-xs"
                />
              </div>
              <Select
                value={departmentId}
                onValueChange={(v) => {
                  setDepartmentId(v);
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-44 text-xs">
                  <SelectValue placeholder={isEn ? "Department" : "विभाग"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{isEn ? "All Departments" : "सर्व विभाग"}</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.nameMr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant={needsContact ? "default" : "outline"}
                className="h-8 text-xs"
                onClick={() => {
                  setNeedsContact((v) => !v);
                  setPage(1);
                }}
              >
                {isEn ? "Missing Contact Only" : "फक्त संपर्क नसलेले"}
              </Button>
            </div>
          }
        >
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[900px] text-[12px]">
              <thead className="bg-muted/60 text-left text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-semibold">{isEn ? "Officer / Code" : "अधिकारी / कोड"}</th>
                  <th className="px-3 py-2 font-semibold">{isEn ? "Department" : "विभाग"}</th>
                  <th className="px-3 py-2 font-semibold">{isEn ? "Mobile & Email" : "मोबाईल व ईमेल"}</th>
                  <th className="px-3 py-2 font-semibold">{isEn ? "Linked User" : "जोडलेला वापरकर्ता"}</th>
                  <th className="px-3 py-2 text-center font-semibold">{isEn ? "Active / Closed Letters" : "सक्रिय / बंद पत्रे"}</th>
                  <th className="px-3 py-2 font-semibold">{isEn ? "Alerts" : "सूचना"}</th>
                  <th className="px-3 py-2 text-right font-semibold">{isEn ? "Action" : "कृती"}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="size-4 animate-spin" /> {isEn ? "Loading..." : "लोड होत आहे..."}
                      </span>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-xs text-muted-foreground">
                      {isEn ? "No officers found." : "अधिकारी आढळले नाहीत."}
                    </td>
                  </tr>
                ) : (
                  rows.map((o) => (
                    <tr key={o.id} className="border-t border-border">
                      <td className="px-3 py-2">
                        <div className="font-medium text-foreground">{o.name}</div>
                        {o.eoffice_code && (
                          <div className="font-mono text-[10px] text-muted-foreground">{o.eoffice_code}</div>
                        )}
                      </td>
                      <td className="px-3 py-2 max-w-[220px]">
                        <div className="truncate">{o.Department?.name || o.department_name || "—"}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col gap-0.5 text-[11px]">
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Phone className="size-3 text-emerald-600" />
                            {o.mobile || <span className="text-amber-600 italic">{isEn ? "Not set" : "नोंद नाही"}</span>}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Mail className="size-3 text-blue-600" />
                            {o.email || <span className="text-muted-foreground italic">—</span>}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        {o.User ? (
                          <Badge variant="outline" className="gap-1 text-[10px] border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                            <UserCheck className="size-3" /> {o.User.name}
                          </Badge>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center tabular-nums">
                        <span className="font-semibold text-amber-600">{o.letterCounts?.active ?? 0}</span>
                        <span className="text-muted-foreground"> / </span>
                        <span className="font-semibold text-emerald-600">{o.letterCounts?.closed ?? 0}</span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex gap-1">
                          {o.notify_sms && <Badge variant="secondary" className="text-[9px]">SMS</Badge>}
                          {o.notify_email && <Badge variant="secondary" className="text-[9px]">Email</Badge>}
                          {o.notify_in_app && <Badge variant="secondary" className="text-[9px]">App</Badge>}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => openEdit(o)}>
                          <Edit3 className="size-3" /> {isEn ? "Edit" : "संपादन"}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {total} {isEn ? "total" : "एकूण"} · {isEn ? "Page" : "पृष्ठ"} {page}/{pages}
            </span>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-7 text-xs" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                {isEn ? "Prev" : "मागील"}
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                {isEn ? "Next" : "पुढील"}
              </Button>
            </div>
          </div>
        </SectionCard>
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm">
              {editing?.id ? (isEn ? "Edit Officer Contact & Preferences" : "अधिकारी तपशील संपादित करा") : (isEn ? "Add Officer" : "नवीन अधिकारी जोडा")}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {isEn ? "Configure SMS/Email contact and link a system login user account." : "SMS/Email सूचनांसाठी मोबाईल, ईमेल व वापरकर्ता खाते जोडा."}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="space-y-3 text-xs">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <Label className="mb-1 block text-[11px]">{isEn ? "Name" : "अधिकाऱ्याचे नाव"}</Label>
                  <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="h-8 text-xs" />
                </div>
                <div>
                  <Label className="mb-1 block text-[11px]">eOffice Code</Label>
                  <Input value={editing.eoffice_code} onChange={(e) => setEditing({ ...editing, eoffice_code: e.target.value })} className="h-8 text-xs font-mono" />
                </div>
                <div>
                  <Label className="mb-1 block text-[11px]">{isEn ? "Mobile (10 digits)" : "मोबाईल क्रमांक"}</Label>
                  <Input value={editing.mobile} onChange={(e) => setEditing({ ...editing, mobile: e.target.value })} placeholder="9876543210" className="h-8 text-xs font-mono" />
                </div>
                <div>
                  <Label className="mb-1 block text-[11px]">{isEn ? "Email" : "ईमेल"}</Label>
                  <Input value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} placeholder="officer@maharashtra.gov.in" className="h-8 text-xs font-mono" />
                </div>
                <div>
                  <Label className="mb-1 block text-[11px]">{isEn ? "Department" : "विभाग"}</Label>
                  <Select value={editing.department_id || "none"} onValueChange={(v) => setEditing({ ...editing, department_id: v })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">—</SelectItem>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.nameMr}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="mb-1 block text-[11px]">{isEn ? "Link Login User" : "लॉगिन वापरकर्ता"}</Label>
                  <Select value={editing.user_id || "none"} onValueChange={(v) => setEditing({ ...editing, user_id: v })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">—</SelectItem>
                      {users.map((u) => (
                        <SelectItem key={u.id} value={u.id}>{u.name} ({u.email})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-5 rounded-lg border border-border bg-muted/30 p-3">
                <label className="flex items-center gap-2">
                  <Switch checked={editing.notify_sms} onCheckedChange={(v) => setEditing({ ...editing, notify_sms: v })} />
                  <span>SMS Alerts</span>
                </label>
                <label className="flex items-center gap-2">
                  <Switch checked={editing.notify_email} onCheckedChange={(v) => setEditing({ ...editing, notify_email: v })} />
                  <span>Email Alerts</span>
                </label>
                <label className="flex items-center gap-2">
                  <Switch checked={editing.notify_in_app} onCheckedChange={(v) => setEditing({ ...editing, notify_in_app: v })} />
                  <span>In-App Alerts</span>
                </label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setEditing(null)}>
              {isEn ? "Cancel" : "रद्द करा"}
            </Button>
            <Button size="sm" disabled={saving} onClick={save}>
              {saving && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              {isEn ? "Save" : "जतन करा"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
