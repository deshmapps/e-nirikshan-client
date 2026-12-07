"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRightLeft,
  BellRing,
  CheckCircle2,
  Paperclip,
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
  addLetterRemark,
  sendReminder,
} from "@/lib/en/services";
import { apiClient } from "@/lib/axios";
import { draftReply, summarise } from "@/lib/en/ai";
import { auditCtx, can } from "@/lib/en/auth";
import { useDbVersion } from "@/lib/en/use-db";
import { useTranslation } from "@/i18n/i18n";

export default function LetterDetail() {
  useDbVersion();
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

  const reload = useCallback(() => {
    if (letterId) {
      apiClient.get(`/correspondence/letters/${letterId}`).then((res) => {
        if (res.data?.success) {
          const l = res.data.data;
          setData({
            letter: l,
            movements: l.Movements || [],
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
  }, [reload]);

  if (!data) {
    return <div className="p-6 text-sm text-muted-foreground">{t("letterDetail.loading")}</div>;
  }
  const { letter, movements, remarks, escalations, audit } = data;
  const closed = ["निकाली", "बंद", "RESOLVED", "DISPATCHED", "CLOSED"].includes(letter.status);
  const sla = slaState(letter.due_date, letter.received_date || letter.createdAt, closed);
  const ctx = auditCtx();

  function act(fn: () => void, message: string) {
    fn();
    reload();
    toast.success(message);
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
              onClick={() => act(() => sendReminder(ctx, letter.id, compNo, "letters"), t("letterDetail.reminderSent"))}
            >
              <BellRing className="size-3.5" /> {t("letterDetail.reminder")}
            </Button>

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
                { label: language === "en" ? "Sender Name" : "प्रेषक नाव", value: letter.sender_name || (letter.sender_details ? letter.sender_details.split('\n')[0] : "—") },
                { label: language === "en" ? "Sender Address" : "प्रेषक पत्ता", value: letter.sender_address || "—" },
                { label: language === "en" ? "Sender Mobile Number" : "मोबाईल क्रमांक", value: letter.sender_mobile && letter.sender_mobile !== "—" ? letter.sender_mobile : (language === "en" ? "Not Available" : "उपलब्ध नाही") },
                { label: language === "en" ? "Sender Email" : "ईमेल", value: letter.sender_email && letter.sender_email !== "—" ? letter.sender_email : (language === "en" ? "Not Available" : "उपलब्ध नाही") },
                { label: language === "en" ? "Sent To Name" : "पाठवले (नाव)", value: letter.sent_to_name || (letter.sent_to ? letter.sent_to.split(/\s*[-–—]\s*/)[0] : "—") },
                { label: language === "en" ? "Sent To Department" : "पाठवले (विभाग)", value: letter.sent_to_department || (letter.sent_to && letter.sent_to.includes('-') ? letter.sent_to.split(/\s*[-–—]\s*/).slice(1).join(' - ') : "—") },
                { label: language === "en" ? "Currently With Name" : "सध्या कोणाकडे (नाव)", value: letter.currently_with_name || (letter.currently_with ? letter.currently_with.split(/\s*[-–—]\s*/)[0] : "—") },
                { label: language === "en" ? "Currently With Department" : "सध्या कोणाकडे (विभाग)", value: letter.currently_with_department || (letter.currently_with && letter.currently_with.includes('-') ? letter.currently_with.split(/\s*[-–—]\s*/).slice(1).join(' - ') : "—") },
                { label: t("letterDetail.currentFileNo"), value: letter.current_file_number || "—" },
                { label: t("letters.colActionTaken"), value: letter.action_taken_by_department || "—" },
                { label: language === "en" ? "Category" : "वर्गवारी", value: letter.category || (letter.Category ? (language === "en" ? letter.Category.name : (letter.Category.nameMr || letter.Category.name)) : "—") },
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
          </SectionCard>

          <SectionCard title={t("letterDetail.actionLogs")} contentClassName="p-0">
            <Tabs defaultValue="journey">
              <TabsList className="m-3 h-8">
                <TabsTrigger value="journey" className="text-xs">
                  {language === "en" ? `Journey (${journeyData?.journey?.length || 0})` : `जीवनचक्र प्रवास (${journeyData?.journey?.length || 0})`}
                </TabsTrigger>
                <TabsTrigger value="movements" className="text-xs">
                  {`${t("letterDetail.movements")} (${movements.length})`}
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
                          Upload ID: {mv.uploadId}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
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
                      act(() => addLetterRemark(ctx, letter.id, remark), t("letterDetail.remarkSaved"));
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
                onClick={() => setDraft(draftReply({ ...letter, reference: compNo, senderName: letter.sender_details || letter.sender_name }))}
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
