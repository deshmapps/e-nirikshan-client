"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRightLeft,
  BellRing,
  CheckCircle2,
  Mail,
  MessageSquare,
  Paperclip,
  Send,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AiBanner,
  DefinitionList,
  PageHeader,
  SectionCard,
  SlaPill,
  StatusBadge,
} from "@/components/en/primitives";
import { LetterJourneyStepper } from "@/components/en/LetterJourneyStepper";
import { fmtDate, fmtDateTime, relTime, slaState } from "@/lib/en/format";
import {
  sendReminder,
} from "@/lib/en/services";
import { apiClient } from "@/lib/axios";
import { draftReply, summarise } from "@/lib/en/ai";
import { auditCtx, can } from "@/lib/en/auth";
import { useTranslation } from "@/i18n/i18n";

export default function LetterDetail() {
  const { language, t } = useTranslation();
  const params = useParams();
  const letterId = params.letterId as string;
  const [data, setData] = useState<any>(null);
  const [journeyData, setJourneyData] = useState<any>(null);
  const [remark, setRemark] = useState("");
  const [officerId, setOfficerId] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [ai, setAi] = useState<{ summary: string; bullets: readonly string[] } | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [pool, setPool] = useState<any[]>([]);
  const [catRules, setCatRules] = useState<any[]>([]);
  const [msgChannel, setMsgChannel] = useState<"SMS" | "EMAIL" | "TAPAL">("SMS");
  const [msgRecipient, setMsgRecipient] = useState<"SENDER" | "OFFICER">("SENDER");
  const [msgBody, setMsgBody] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  const reload = useCallback(() => {
    if (letterId) {
      apiClient.get(`/correspondence/letters/${letterId}`).then((res) => {
        if (res.data?.success) {
          const l = res.data.data;
          setData({
            letter: l,
            movements: l.Movements || [],
            communicationLogs: l.CommunicationLogs || [],
            dispatches: l.Dispatches || (l.Dispatch ? [l.Dispatch] : []),
            remarks: [],
            escalations: l.Escalations || [],
            audit: []
          });
        }
      });

      apiClient.get(`/correspondence/letters/${letterId}/journey`).then((res) => {
        if (res.data?.success && res.data.data) {
          setJourneyData(res.data.data);
        }
      }).catch(() => {});
    }
  }, [letterId]);

  useEffect(() => {
    reload();
    apiClient.get("/officers").then(res => {
      if (res.data?.success) setPool(res.data.data);
    });
    apiClient.get("/masters/category-rules").then(res => {
      if (res.data?.success && res.data.data?.rules) setCatRules(res.data.data.rules);
    }).catch(() => {});
  }, [reload]);

  if (!data) {
    return <div className="p-6 text-sm text-muted-foreground">{t("letterDetail.loading")}</div>;
  }
  const { letter, movements, communicationLogs = [], dispatches = [], remarks, escalations, audit } = data;
  const closed = ["निकाली", "बंद", "RESOLVED", "DISPATCHED", "CLOSED", "Closed"].includes(letter.status);
  const sla = slaState(letter.due_date, letter.received_date || letter.createdAt, closed);
  const ctx = auditCtx();

  async function act(fn: () => Promise<any> | void, message: string) {
    try {
      await fn();
      reload();
      toast.success(message);
    } catch {
      toast.error("Action failed");
    }
  }

  const compNo = letter.computer_number || letter.reference_number || "—";

  return (
    <>
      <PageHeader
        title={compNo}
        subtitle={letter.subject || "—"}
        breadcrumbs={[
          { label: t("letters.home"), href: "/dashboard" },
          { label: t("letters.title"), href: "/letters" },
          { label: compNo },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => void act(() => sendReminder(ctx, letter.id, compNo, "letters"), t("letterDetail.reminderSent"))}
            >
              <BellRing className="size-3.5" /> {t("letterDetail.reminder")}
            </Button>

            <ActionDialog
              trigger={
                <Button variant="outline" size="sm" className="gap-1">
                  <MessageSquare className="size-3.5" /> {language === "en" ? "Send SMS / Email" : "SMS / Email पाठवा"}
                </Button>
              }
              title={language === "en" ? "Send Update Message" : "प्रेषक किंवा अधिकाऱ्याला अद्यतन संदेश पाठवा"}
              description={`${compNo} — ${letter.sender_mobile || "No Mobile"}`}
              onConfirm={() => {
                setSendingMsg(true);
                apiClient
                  .post("/communications/send-custom", {
                    letterId: letter.id,
                    recipientType: msgRecipient,
                    channel: msgChannel,
                    message: msgBody,
                  })
                  .then((res) => {
                    const st = res.data?.data?.status || "SENT";
                    toast.success(`${msgChannel} ${st}`);
                    setMsgBody("");
                    reload();
                  })
                  .catch(() => toast.error("Failed to send message"))
                  .finally(() => setSendingMsg(false));
              }}
            >
              <div className="grid grid-cols-2 gap-2">
                <Select value={msgRecipient} onValueChange={(v: any) => setMsgRecipient(v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SENDER">{language === "en" ? "Sender (प्रेषक)" : "प्रेषक (Sender)"}</SelectItem>
                    <SelectItem value="OFFICER">{language === "en" ? "Current Officer" : "सध्याचा अधिकारी"}</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={msgChannel} onValueChange={(v: any) => setMsgChannel(v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SMS">SMS</SelectItem>
                    <SelectItem value="EMAIL">Email</SelectItem>
                    <SelectItem value="TAPAL">Tapal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Textarea
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                rows={3}
                placeholder={language === "en" ? "Leave blank to use default status message..." : "रिकामे ठेवल्यास स्वयंचलित सद्यस्थिती संदेश जाईल..."}
                className="text-xs"
              />
            </ActionDialog>

            <ActionDialog
              trigger={
                <Button variant="outline" size="sm" className="gap-1" disabled={closed}>
                  <UserPlus className="size-3.5" /> {t("letterDetail.assign")}
                </Button>
              }
              title={t("letterDetail.assignTitle")}
              description={t("letterDetail.assignDesc")}
              onConfirm={() => {
                if (!officerId || !reason.trim()) { toast.error("अधिकारी व कारण आवश्यक."); return; }
                apiClient.put(`/correspondence/letters/${letter.id}`, { assigned_to: officerId, status: "IN_PROGRESS" })
                  .then(() => act(() => { }, t("letterDetail.assignSuccess")));
                setReason("");
              }}
            >
              <OfficerPicker value={officerId} onChange={setOfficerId} pool={pool} placeholder={t("letterDetail.selectOfficer")} />
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t("letterDetail.assignReasonPlaceholder")}
                rows={3}
                className="text-sm"
              />
            </ActionDialog>

            <ActionDialog
              trigger={
                <Button variant="outline" size="sm" className="gap-1" disabled={closed}>
                  <ArrowRightLeft className="size-3.5" /> {t("letterDetail.forward")}
                </Button>
              }
              title={t("letterDetail.forwardTitle")}
              description={t("letterDetail.forwardDesc")}
              onConfirm={() => {
                if (!officerId || !reason.trim()) { toast.error("अधिकारी व कारण आवश्यक."); return; }
                apiClient.put(`/correspondence/letters/${letter.id}`, { assigned_to: officerId, status: "IN_PROGRESS" })
                  .then(() => act(() => { }, t("letterDetail.forwardSuccess")));
                setReason("");
              }}
            >
              <OfficerPicker value={officerId} onChange={setOfficerId} pool={pool} placeholder={t("letterDetail.selectOfficer")} />
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t("letterDetail.forwardReasonPlaceholder")}
                rows={3}
                className="text-sm"
              />
            </ActionDialog>

            {can("letters:escalate" as never) && (
              <ActionDialog
                trigger={
                  <Button variant="outline" size="sm" className="gap-1" disabled={closed}>
                    <AlertTriangle className="size-3.5" /> {t("letterDetail.escalate")}
                  </Button>
                }
                title={t("letterDetail.escalateTitle")}
                description={t("letterDetail.escalateDesc")}
                onConfirm={() => {
                  if (!reason.trim()) { toast.error("कारण आवश्यक."); return; }
                  apiClient.post(`/correspondence/letters/${letter.id}/escalate`, { reason })
                    .then(() => act(() => { }, t("letterDetail.escalateSuccess")));
                  setReason("");
                }}
              >
                <Textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t("letterDetail.escalateReasonPlaceholder")}
                  rows={3}
                  className="text-sm"
                />
              </ActionDialog>
            )}

            <ActionDialog
              trigger={
                <Button size="sm" className="gap-1" disabled={closed}>
                  <CheckCircle2 className="size-3.5" /> {t("letterDetail.dispose")}
                </Button>
              }
              title={t("letterDetail.disposeTitle")}
              description={t("letterDetail.disposeDesc")}
              onConfirm={() => {
                if (!note.trim()) { toast.error("टिप्पणी आवश्यक."); return; }
                apiClient.put(`/correspondence/letters/${letter.id}`, { status: "DISPATCHED", remarks: note })
                  .then(() => act(() => { }, t("letterDetail.disposeSuccess")));
                setNote("");
              }}
            >
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t("letterDetail.disposeRemarksPlaceholder")}
                rows={3}
                className="text-sm"
              />
            </ActionDialog>
          </>
        }
      />

      <div className="grid gap-4 p-4 sm:p-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <SectionCard
            title={t("letterDetail.caseDetails")}
            actions={
              <div className="flex items-center gap-2">
                <StatusBadge status={letter.status} />
              </div>
            }
          >
            <DefinitionList
              items={[
                { label: "Computer No.", value: compNo },
                { label: t("letters.colSubject"), value: letter.subject || "—" },
                { label: language === "en" ? "Sender Name" : "प्रेषक नाव", value: letter.sender_name || "—" },
                { label: language === "en" ? "Sender Address" : "प्रेषक पत्ता", value: letter.sender_address || "—" },
                { label: language === "en" ? "Sender Mobile Number" : "मोबाईल क्रमांक", value: letter.sender_mobile && letter.sender_mobile !== "—" ? letter.sender_mobile : (language === "en" ? "Not Available" : "उपलब्ध नाही") },
                { label: language === "en" ? "Sender Email" : "ईमेल", value: letter.sender_email && letter.sender_email !== "—" ? letter.sender_email : (language === "en" ? "Not Available" : "उपलब्ध नाही") },
                { label: language === "en" ? "Sent To Name" : "पाठवले (नाव)", value: letter.sent_to_name || "—" },
                { label: language === "en" ? "Sent To Department" : "पाठवले (विभाग)", value: letter.sent_to_department || "—" },
                { label: language === "en" ? "Currently With Name" : "सध्या कोणाकडे (नाव)", value: letter.currently_with_name || "—" },
                { label: language === "en" ? "Currently With Department" : "सध्या कोणाकडे (विभाग)", value: letter.currently_with_department || "—" },
                { label: t("letterDetail.currentFileNo"), value: letter.current_file_number || "—" },
                { label: t("letters.colActionTaken"), value: letter.action_taken_by_department || "—" },
                {
                  label: language === "en" ? "Primary Category" : "मुख्य वर्गवारी",
                  value: letter.primary_category
                    ? `${letter.primary_category_id ? `${letter.primary_category_id} · ` : ""}${letter.primary_category}`
                    : (letter.Category ? letter.Category.name : "—"),
                },
                { label: language === "en" ? "Subcategory" : "उपवर्गवारी", value: letter.subcategory || "—" },
                {
                  label: language === "en" ? "Matched Keywords" : "कीवर्ड (Classification)",
                  value: letter.matched_keywords || "—",
                },
                { label: t("letters.colReceivedDate"), value: letter.received_date || letter.createdAt ? fmtDate(letter.received_date || letter.createdAt) : "—" },
                { label: language === "en" ? "Ageing (Days)" : "एकूण वयोमान", value: `${letter.aging_days ?? letter.ageDays ?? 0} ${language === "en" ? "days" : "दिवस"}` },
                { label: language === "en" ? "Last Upload Date" : "शेवटची अपलोड तारीख", value: letter.last_upload_date ? fmtDate(letter.last_upload_date) : "—" },
                { label: language === "en" ? "Last Updated" : "शेवटचे अद्यतन", value: letter.last_updated_timestamp || letter.updatedAt ? fmtDateTime(letter.last_updated_timestamp || letter.updatedAt) : "—" },
                { label: t("letters.colStatus"), value: letter.status || "—" },
              ]}
            />
            {letter.remarks && (
              <div className="mt-4 space-y-2 rounded-md bg-muted/60 p-3 text-xs leading-relaxed border border-border">
                <p><b className="text-foreground">{t("letterDetail.remarks")}:</b> {letter.remarks}</p>
              </div>
            )}
            {catRules.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/20 p-2.5 text-xs">
                <span className="font-medium text-muted-foreground">
                  {language === "en" ? "Reassign Category:" : "वर्गवारी दुरुस्त करा:"}
                </span>
                <Select
                  value={letter.subcategory_id || ""}
                  onValueChange={(val) => {
                    apiClient
                      .put(`/correspondence/letters/${letter.id}`, { subcategory_id: val })
                      .then(() => {
                        toast.success(language === "en" ? "Category updated" : "वर्गवारी अद्ययावत झाली");
                        reload();
                      })
                      .catch(() => toast.error("Failed to update category"));
                  }}
                >
                  <SelectTrigger className="h-7 w-72 text-xs">
                    <SelectValue placeholder={language === "en" ? "Select Subcategory" : "उपवर्गवारी निवडा"} />
                  </SelectTrigger>
                  <SelectContent>
                    {catRules.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.primary_category_id} · {r.subcategory}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </SectionCard>

          <SectionCard title={t("letterDetail.actionLogs")} contentClassName="p-0">
            <Tabs defaultValue="journey">
              <TabsList className="m-3 flex-wrap h-auto gap-1">
                <TabsTrigger value="journey" className="text-xs">
                  {language === "en" ? `Journey (${journeyData?.journey?.length || 0})` : `जीवनचक्र प्रवास (${journeyData?.journey?.length || 0})`}
                </TabsTrigger>
                <TabsTrigger value="movements" className="text-xs">
                  {`${t("letterDetail.movements")} (${movements.length})`}
                </TabsTrigger>
                <TabsTrigger value="comms" className="text-xs">
                  {language === "en" ? `Messages & Tapal (${communicationLogs.length + dispatches.length})` : `संदेश व टपाल (${communicationLogs.length + dispatches.length})`}
                </TabsTrigger>
                <TabsTrigger value="remarks" className="text-xs">
                  {`${t("letterDetail.remarksTab")} (${remarks.length})`}
                </TabsTrigger>
                <TabsTrigger value="esc" className="text-xs">
                  {`${t("letterDetail.escalations")} (${escalations.length})`}
                </TabsTrigger>
                <TabsTrigger value="audit" className="text-xs">
                  {`${t("letterDetail.audit")} (${audit.length})`}
                </TabsTrigger>
                <TabsTrigger value="files" className="text-xs">
                  {`${t("letterDetail.attachments")} (${(letter.attachments || []).length})`}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="journey" className="m-0 border-t border-border p-4">
                <LetterJourneyStepper
                  journey={journeyData?.journey || []}
                  isCompleted={journeyData?.isCompleted ?? closed}
                  statusColor={letter.status_color || (closed ? "Green" : "Yellow")}
                />
              </TabsContent>

              <TabsContent value="movements" className="m-0 border-t border-border">
                <ol className="divide-y divide-border">
                  {movements.length === 0 && (
                    <li className="px-4 py-6 text-center text-xs text-muted-foreground">{t("letters.noMovement")}</li>
                  )}
                  {movements.map((mv: any) => (
                    <li key={mv.id} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium">
                          {mv.field ? `${mv.field}: ${mv.previousValue || '—'} → ${mv.newValue || '—'}` : (mv.action || '—')}
                        </span>
                        <span className="text-[11px] text-muted-foreground">{fmtDateTime(mv.at || mv.createdAt)}</span>
                      </div>
                      {mv.reason && <p className="mt-0.5 text-xs text-muted-foreground">{mv.reason}</p>}
                      {mv.uploadId && (
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Upload ID: {mv.uploadId}{mv.daysHeld !== null && mv.daysHeld !== undefined ? ` · Held ${mv.daysHeld} days` : ""}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </TabsContent>

              <TabsContent value="comms" className="m-0 border-t border-border p-4 space-y-3">
                {dispatches.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-semibold text-foreground">{language === "en" ? "Tapal / Dispatch Records" : "टपाल व रवानगी नोंदी"}</h4>
                    <ul className="divide-y divide-border rounded-md border border-border">
                      {dispatches.map((d: any) => (
                        <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                          <div>
                            <span className="font-mono font-semibold text-primary">{d.dispatch_number}</span>
                            <span className="mx-1.5 text-muted-foreground">·</span>
                            <span>{d.dispatch_mode || d.channel}</span>
                            {d.tracking_number && <span className="ml-2 font-mono text-[11px] text-muted-foreground">({d.tracking_number})</span>}
                          </div>
                          <Badge variant="outline" className="text-[10px]">{d.delivery_status || "DISPATCHED"}</Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-foreground">{language === "en" ? "Outbound SMS / Email / Tapal Log" : "पाठवलेले SMS / Email / टपाल संदेश"}</h4>
                  {communicationLogs.length === 0 ? (
                    <p className="text-xs text-muted-foreground">{language === "en" ? "No messages sent yet for this letter." : "या पत्रासाठी अद्याप कोणताही संदेश पाठवलेला नाही."}</p>
                  ) : (
                    <ul className="divide-y divide-border rounded-md border border-border">
                      {communicationLogs.map((cl: any) => (
                        <li key={cl.id} className="px-3 py-2 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium flex items-center gap-1.5">
                              {cl.channel === "SMS" && <MessageSquare className="size-3 text-emerald-600" />}
                              {cl.channel === "EMAIL" && <Mail className="size-3 text-blue-600" />}
                              {cl.channel === "TAPAL" && <Send className="size-3 text-amber-600" />}
                              <span>{cl.recipient_type} ({cl.recipient_name}) → {cl.destination}</span>
                            </span>
                            <Badge variant={cl.status === "FAILED" ? "destructive" : "secondary"} className="text-[10px]">{cl.status}</Badge>
                          </div>
                          <p className="text-[11px] text-muted-foreground">{cl.message_body}</p>
                          <p className="text-[10px] text-muted-foreground">{fmtDateTime(cl.sent_at || cl.createdAt)}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="remarks" className="m-0 border-t border-border">
                <div className="space-y-2 p-4">
                  <Textarea
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    rows={2}
                    placeholder={t("letterDetail.newRemarkPlaceholder")}
                    className="text-sm"
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!remark.trim()) { toast.error("शेरा रिकामा असू शकत नाही."); return; }
                      act(() => apiClient.put(`/correspondence/letters/${letter.id}`, { remarks: remark.trim() }), t("letterDetail.remarkSaved"));
                      setRemark("");
                    }}
                  >
                    {t("letterDetail.saveRemark")}
                  </Button>
                </div>
                <ul className="divide-y divide-border border-t border-border">
                  {remarks.map((r: any) => (
                    <li key={r.id} className="px-4 py-2.5">
                      <p className="text-xs">{r.text}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {r.author} · {relTime(r.at)}
                      </p>
                    </li>
                  ))}
                </ul>
              </TabsContent>

              <TabsContent value="esc" className="m-0 border-t border-border">
                <ul className="divide-y divide-border">
                  {escalations.length === 0 && (
                    <li className="px-4 py-6 text-center text-xs text-muted-foreground">{t("letterDetail.noEscalations")}</li>
                  )}
                  {escalations.map((e: any) => (
                    <li key={e.id} className="px-4 py-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium">
                          {e.status ? `${t("letters.colStatus")}: ${e.status}` : `${t("letterDetail.level")} ${e.level || 1}`}
                        </span>
                        <span className="text-[11px] text-muted-foreground">{fmtDateTime(e.createdAt || e.raisedAt)}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">{e.reason || "—"}</p>
                    </li>
                  ))}
                </ul>
              </TabsContent>

              <TabsContent value="audit" className="m-0 border-t border-border">
                <ul className="divide-y divide-border">
                  {audit.map((a: any) => (
                    <li key={a.id} className="px-4 py-2.5">
                      <p className="text-xs">{a.summary}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {a.actorName} · {a.action} · {fmtDateTime(a.at)}
                      </p>
                    </li>
                  ))}
                </ul>
              </TabsContent>

              <TabsContent value="files" className="m-0 border-t border-border">
                <ul className="divide-y divide-border">
                  {(letter.attachments || []).length === 0 && (
                    <li className="px-4 py-6 text-center text-xs text-muted-foreground">{t("letterDetail.noAttachments")}</li>
                  )}
                  {(letter.attachments || []).map((f: any) => (
                    <li key={f.id} className="flex items-center gap-2 px-4 py-2.5">
                      <Paperclip className="size-3.5 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate text-xs">{f.name}</span>
                      {f.version && (
                        <Badge variant="outline" className="text-[10px]">
                          {t("letterDetail.version")} {f.version}
                        </Badge>
                      )}
                      {f.sizeKb && <span className="text-[11px] text-muted-foreground">{f.sizeKb} KB</span>}
                    </li>
                  ))}
                </ul>
              </TabsContent>
            </Tabs>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard
            title={t("letterDetail.aiSummary")}
            actions={
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-xs"
                onClick={() => setAi(summarise(`${letter.subject || ""}। ${letter.remarks || ""}`, "letter"))}
              >
                <Sparkles className="size-3" /> {t("letterDetail.generate")}
              </Button>
            }
          >
            <AiBanner />
            {ai ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs leading-relaxed">{ai.summary}</p>
                <ul className="list-disc space-y-1 pl-4 text-[11px] text-muted-foreground">
                  {ai.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">{t("letterDetail.generatePrompt")}</p>
            )}
          </SectionCard>

          <SectionCard
            title={t("letterDetail.replyDraft")}
            description={t("letterDetail.replyDraftDesc")}
            actions={
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-xs"
                onClick={() => setDraft(draftReply({ ...letter, reference: compNo, senderName: letter.sender_name }))}
              >
                <Sparkles className="size-3" /> {t("letterDetail.draftBtn")}
              </Button>
            }
          >
            {draft ? (
              <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={10} className="text-xs" />
            ) : (
              <p className="text-xs text-muted-foreground">{t("letterDetail.draftPrompt")}</p>
            )}
          </SectionCard>

          <SectionCard title={t("letterDetail.relatedLinks")}>
            <div className="flex flex-col gap-2 text-xs">
              <Link href="/letters" className="text-primary hover:underline">
                {t("letterDetail.backToLetters")}
              </Link>
              <Link href="/letters/escalations" className="text-primary hover:underline">
                {t("letterDetail.escalationCell")}
              </Link>
              <Link href="/atr" className="text-primary hover:underline">
                {t("letterDetail.atr")}
              </Link>
            </div>
          </SectionCard>
        </div>
      </div>
    </>
  );
}

function OfficerPicker({
  value,
  onChange,
  pool,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  pool: { id: string; nameMr: string; designationMr: string }[];
  placeholder?: string;
}) {
  const { t } = useTranslation();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 text-sm">
        <SelectValue placeholder={placeholder || t("letterDetail.selectOfficer")} />
      </SelectTrigger>
      <SelectContent>
        {pool.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            <span data-no-translate>
              {o.nameMr} — {o.designationMr}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ActionDialog({
  trigger,
  title,
  description,
  children,
  onConfirm,
}: {
  trigger: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">{title}</DialogTitle>
          <DialogDescription className="text-xs">{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">{children}</div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
            {t("letterDetail.cancel")}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              onConfirm();
              setOpen(false);
            }}
          >
            {t("letterDetail.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
