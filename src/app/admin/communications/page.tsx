"use client";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Edit3, Loader2, Mail, MessageSquare, Send, ShieldAlert, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { fmtDateTime } from "@/lib/en/format";
import { useTranslation } from "@/i18n/i18n";

export default function CommunicationsAdminPage() {
  const { language } = useTranslation();
  const isEn = language === "en";

  const [templates, setTemplates] = useState<any[]>([]);
  const [editingTpl, setEditingTpl] = useState<any | null>(null);
  const [savingTpl, setSavingTpl] = useState(false);

  const [logs, setLogs] = useState<any[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logSummary, setLogSummary] = useState({ sent: 0, sandbox: 0, skipped: 0, failed: 0 });
  const [logSearch, setLogSearch] = useState("");
  const [logChannel, setLogChannel] = useState("all");
  const [logStatus, setLogStatus] = useState("all");
  const [logPage, setLogPage] = useState(1);
  const [loadingLogs, setLoadingLogs] = useState(true);

  const loadTemplates = useCallback(async () => {
    try {
      const res = await apiClient.get("/communications/templates");
      if (res.data?.success && Array.isArray(res.data.data)) setTemplates(res.data.data);
    } catch {
      toast.error("Failed to load templates");
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const res = await apiClient.get("/communications/logs", {
        params: { computerNumber: logSearch, channel: logChannel, status: logStatus, page: logPage, pageSize: 25 },
      });
      if (res.data?.success && res.data.data) {
        setLogs(res.data.data.rows || []);
        setLogsTotal(res.data.data.total || 0);
        if (res.data.data.summary) setLogSummary(res.data.data.summary);
      }
    } catch {
      toast.error("Failed to load communication logs");
    } finally {
      setLoadingLogs(false);
    }
  }, [logSearch, logChannel, logStatus, logPage]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const saveTemplate = async () => {
    if (!editingTpl) return;
    setSavingTpl(true);
    try {
      await apiClient.put(`/communications/templates/${editingTpl.id}`, editingTpl);
      toast.success(isEn ? "Template saved" : "टेम्प्लेट जतन झाले");
      setEditingTpl(null);
      await loadTemplates();
    } catch {
      toast.error("Failed to save template");
    } finally {
      setSavingTpl(false);
    }
  };

  const logPages = Math.max(1, Math.ceil(logsTotal / 25));

  return (
    <>
      <PageHeader
        title={isEn ? "Communications & Notification Templates" : "संदेश व टेम्प्लेट्स केंद्र (SMS / Email / Tapal)"}
        subtitle={
          isEn
            ? "Configure DLT SMS/Email triggers for senders and officers, and audit outbound delivery logs"
            : "प्रेषक व अधिकाऱ्यांना जाणाऱ्या SMS/Email/टपाल संदेशांचे टेम्प्लेट्स व वितरण नोंदी"
        }
        breadcrumbs={[
          { label: isEn ? "Home" : "मुख्यपृष्ठ", href: "/dashboard" },
          { label: isEn ? "Admin" : "प्रशासन", href: "/admin" },
          { label: isEn ? "Communications" : "संदेश केंद्र" },
        ]}
      />

      <div className="space-y-4 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label={isEn ? "Sent / Delivered" : "पाठवलेले (Sent)"} value={logSummary.sent} icon={<CheckCircle2 className="size-4" />} tone="success" />
          <KpiCard label={isEn ? "Sandbox Preview" : "सँडबॉक्स चाचणी (Sandbox)"} value={logSummary.sandbox} icon={<MessageSquare className="size-4" />} tone="primary" />
          <KpiCard label={isEn ? "Skipped (No Contact)" : "संपर्क नसल्याने वगळले"} value={logSummary.skipped} icon={<ShieldAlert className="size-4" />} tone="warning" />
          <KpiCard label={isEn ? "Failed" : "अयशस्वी (Failed)"} value={logSummary.failed} icon={<Send className="size-4" />} tone="danger" />
        </div>

        <Tabs defaultValue="logs">
          <TabsList>
            <TabsTrigger value="logs" className="text-xs">
              {isEn ? `Delivery Logs (${logsTotal})` : `वितरण नोंदी (${logsTotal})`}
            </TabsTrigger>
            <TabsTrigger value="templates" className="text-xs">
              {isEn ? `Notification Templates (${templates.length})` : `संदेश टेम्प्लेट्स (${templates.length})`}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="logs" className="mt-3">
            <SectionCard
              title={isEn ? "Outbound Communication Audit Log" : "पाठवलेल्या संदेशांची नोंद (Communication Logs)"}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={logSearch}
                    onChange={(e) => {
                      setLogSearch(e.target.value);
                      setLogPage(1);
                    }}
                    placeholder={isEn ? "Computer No..." : "Computer No. शोधा..."}
                    className="h-8 w-44 text-xs font-mono"
                  />
                  <Select value={logChannel} onValueChange={(v) => { setLogChannel(v); setLogPage(1); }}>
                    <SelectTrigger className="h-8 w-32 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{isEn ? "All Channels" : "सर्व चॅनेल"}</SelectItem>
                      <SelectItem value="SMS">SMS</SelectItem>
                      <SelectItem value="EMAIL">Email</SelectItem>
                      <SelectItem value="TAPAL">Tapal</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={logStatus} onValueChange={(v) => { setLogStatus(v); setLogPage(1); }}>
                    <SelectTrigger className="h-8 w-40 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{isEn ? "All Status" : "सर्व स्थिती"}</SelectItem>
                      <SelectItem value="SENT">SENT</SelectItem>
                      <SelectItem value="SANDBOX">SANDBOX</SelectItem>
                      <SelectItem value="SKIPPED_NO_CONTACT">SKIPPED_NO_CONTACT</SelectItem>
                      <SelectItem value="FAILED">FAILED</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              }
            >
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[920px] text-[12px]">
                  <thead className="bg-muted/60 text-left text-[11px] uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Date/Time</th>
                      <th className="px-3 py-2 font-semibold">Computer No.</th>
                      <th className="px-3 py-2 font-semibold">Event / Recipient</th>
                      <th className="px-3 py-2 font-semibold">Channel / Destination</th>
                      <th className="px-3 py-2 font-semibold">Message</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingLogs ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-8 text-center text-xs text-muted-foreground">
                          <Loader2 className="mx-auto size-4 animate-spin" />
                        </td>
                      </tr>
                    ) : logs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-8 text-center text-xs text-muted-foreground">
                          {isEn ? "No communication logs yet." : "अद्याप कोणतेही संदेश नोंदवलेले नाहीत."}
                        </td>
                      </tr>
                    ) : (
                      logs.map((l) => (
                        <tr key={l.id} className="border-t border-border">
                          <td className="px-3 py-2 whitespace-nowrap text-[11px] text-muted-foreground">{fmtDateTime(l.sent_at || l.createdAt)}</td>
                          <td className="px-3 py-2 font-mono font-semibold text-primary">{l.computer_number || "—"}</td>
                          <td className="px-3 py-2">
                            <div className="font-medium">{l.recipient_name || "—"}</div>
                            <div className="text-[10px] text-muted-foreground">{l.recipient_type} · {l.event_code}</div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1 font-medium">
                              {l.channel === "SMS" && <MessageSquare className="size-3 text-emerald-600" />}
                              {l.channel === "EMAIL" && <Mail className="size-3 text-blue-600" />}
                              {l.channel === "TAPAL" && <Truck className="size-3 text-amber-600" />}
                              <span>{l.channel}</span>
                            </div>
                            <div className="font-mono text-[11px] text-muted-foreground">{l.destination}</div>
                          </td>
                          <td className="px-3 py-2 max-w-[320px]">
                            <p className="line-clamp-2 text-[11px] text-muted-foreground">{l.message_body}</p>
                            {l.error_message && <p className="text-[10px] text-destructive">{l.error_message}</p>}
                          </td>
                          <td className="px-3 py-2">
                            <Badge
                              variant={
                                l.status === "SENT" || l.status === "DELIVERED"
                                  ? "default"
                                  : l.status === "FAILED"
                                    ? "destructive"
                                    : "secondary"
                              }
                              className="text-[10px]"
                            >
                              {l.status}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>{logsTotal} logs · Page {logPage}/{logPages}</span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" className="h-7 text-xs" disabled={logPage <= 1} onClick={() => setLogPage((p) => p - 1)}>Prev</Button>
                  <Button size="sm" variant="outline" className="h-7 text-xs" disabled={logPage >= logPages} onClick={() => setLogPage((p) => p + 1)}>Next</Button>
                </div>
              </div>
            </SectionCard>
          </TabsContent>

          <TabsContent value="templates" className="mt-3">
            <div className="grid gap-3 md:grid-cols-2">
              {templates.map((tpl) => (
                <SectionCard
                  key={tpl.id}
                  title={tpl.label}
                  description={`${tpl.event_code}${tpl.dlt_template_id ? ` · DLT: ${tpl.dlt_template_id}` : ""}`}
                  actions={
                    <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setEditingTpl({ ...tpl })}>
                      <Edit3 className="size-3" /> {isEn ? "Configure" : "संपादन"}
                    </Button>
                  }
                >
                  <div className="space-y-2 text-xs">
                    <p className="rounded-md bg-muted/40 p-2.5 text-[11px] leading-relaxed">{tpl.sms_body_mr}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {tpl.notify_sender_sms && <Badge variant="outline" className="text-[10px]">Sender SMS</Badge>}
                      {tpl.notify_sender_email && <Badge variant="outline" className="text-[10px]">Sender Email</Badge>}
                      {tpl.notify_officer_sms && <Badge variant="outline" className="text-[10px]">Officer SMS</Badge>}
                      {tpl.notify_officer_in_app && <Badge variant="outline" className="text-[10px]">Officer In-App</Badge>}
                      <Badge variant={tpl.active ? "default" : "secondary"} className="text-[10px]">
                        {tpl.active ? "Active" : "Paused"}
                      </Badge>
                    </div>
                  </div>
                </SectionCard>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={Boolean(editingTpl)} onOpenChange={(o) => !o && setEditingTpl(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-sm">{editingTpl?.label}</DialogTitle>
            <DialogDescription className="text-xs">
              Placeholders: {"{{computerNumber}}, {{subject}}, {{senderName}}, {{officerName}}, {{department}}, {{actionTaken}}, {{status}}, {{trackingNo}}, {{trackingUrl}}, {{count}}"}
            </DialogDescription>
          </DialogHeader>
          {editingTpl && (
            <div className="space-y-3 text-xs">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <Label className="mb-1 block text-[11px]">DLT Template ID (Gov SMS)</Label>
                  <Input
                    value={editingTpl.dlt_template_id || ""}
                    onChange={(e) => setEditingTpl({ ...editingTpl, dlt_template_id: e.target.value })}
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2">
                    <Switch checked={editingTpl.active} onCheckedChange={(v) => setEditingTpl({ ...editingTpl, active: v })} />
                    <span>Template Active</span>
                  </label>
                </div>
              </div>
              <div>
                <Label className="mb-1 block text-[11px]">Marathi SMS Template</Label>
                <Textarea
                  rows={3}
                  value={editingTpl.sms_body_mr || ""}
                  onChange={(e) => setEditingTpl({ ...editingTpl, sms_body_mr: e.target.value })}
                  className="text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[11px]">English SMS Template</Label>
                <Textarea
                  rows={2}
                  value={editingTpl.sms_body_en || ""}
                  onChange={(e) => setEditingTpl({ ...editingTpl, sms_body_en: e.target.value })}
                  className="text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[11px]">Email Subject</Label>
                <Input
                  value={editingTpl.email_subject || ""}
                  onChange={(e) => setEditingTpl({ ...editingTpl, email_subject: e.target.value })}
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[11px]">Email Body</Label>
                <Textarea
                  rows={3}
                  value={editingTpl.email_body || ""}
                  onChange={(e) => setEditingTpl({ ...editingTpl, email_body: e.target.value })}
                  className="text-xs"
                />
              </div>
              <div className="grid gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-2">
                <label className="flex items-center gap-2">
                  <Switch checked={editingTpl.notify_sender_sms} onCheckedChange={(v) => setEditingTpl({ ...editingTpl, notify_sender_sms: v })} />
                  <span>Notify Sender (SMS)</span>
                </label>
                <label className="flex items-center gap-2">
                  <Switch checked={editingTpl.notify_sender_email} onCheckedChange={(v) => setEditingTpl({ ...editingTpl, notify_sender_email: v })} />
                  <span>Notify Sender (Email)</span>
                </label>
                <label className="flex items-center gap-2">
                  <Switch checked={editingTpl.notify_officer_sms} onCheckedChange={(v) => setEditingTpl({ ...editingTpl, notify_officer_sms: v })} />
                  <span>Notify Officer (SMS)</span>
                </label>
                <label className="flex items-center gap-2">
                  <Switch checked={editingTpl.notify_officer_in_app} onCheckedChange={(v) => setEditingTpl({ ...editingTpl, notify_officer_in_app: v })} />
                  <span>Notify Officer (In-App)</span>
                </label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setEditingTpl(null)}>Cancel</Button>
            <Button size="sm" disabled={savingTpl} onClick={saveTemplate}>
              {savingTpl && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              Save Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
