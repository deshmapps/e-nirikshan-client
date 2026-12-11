"use client";

import { useEffect, useState } from "react";
import { Mail, MessageSquare, Pencil, Printer, Send, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable, type Column } from "@/components/en/DataTable";
import { FilterBar } from "@/components/en/FilterBar";
import { KpiCard, PageHeader, StatusBadge } from "@/components/en/primitives";
import { fmtDate } from "@/lib/en/format";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";

export type LetterRow = any;

const CHANNELS = [
  { key: "ईमेल", enKey: "Email", icon: Mail },
  { key: "एसएमएस", enKey: "SMS", icon: MessageSquare },
  { key: "टपाल", enKey: "Post", icon: Truck },
  { key: "कुरिअर", enKey: "Courier", icon: Send },
] as const;

function getChannel(modeKey?: string | null) {
  if (!modeKey) return null;
  return CHANNELS.find(
    (c) =>
      c.key === modeKey ||
      c.enKey.toLowerCase() === modeKey.toLowerCase() ||
      (modeKey === "ई-मेल" && c.key === "ईमेल") ||
      (modeKey === "स्पीड पोस्ट" && c.key === "टपाल")
  );
}

function getChannelLabel(modeKey?: string | null, isEn = false) {
  if (!modeKey || modeKey === "—") return "—";
  const found = getChannel(modeKey);
  if (found) return isEn ? found.enKey : found.key;
  return modeKey;
}

function draftBody(r: LetterRow, lang: "mr" | "en" = "mr") {
  const compNo = r.computer_number || r.reference || "—";
  if (lang === "en") {
    return `Sir / Madam,

        We have received your representation regarding ${r.subject}.

        Having perused the said representation, the representation / letter (Computer No. ${compNo}, dated ${fmtDate(r.receivedAt)}) has been forwarded to the Office of the Principal Secretary, Rural Development Department for further necessary action. You are requested to follow up with the concerned authority in this regard.

        Regards,`;
  }

  return `महोदय,

        आपले ${r.subject} याबाबतचे निवेदन प्राप्त झाले आहे.

        सदर निवेदनाचे अवलोकन करून, निवेदन / पत्र जावक क्र. ${compNo} दि. ${fmtDate(r.receivedAt)} नुसार प्रधान सचिव, ग्रामविकास विभाग यांचे कार्यालयास पुढील कार्यवाहीकरीता पाठविण्यात आले आहे. तरी, आपण या प्रकरणी संबंधितांशी संपर्क साधावा.

        कळावे,`;
}

function DraftDialog({
  row,
  onClose,
  onDispatched,
}: {
  row: LetterRow | null;
  onClose: () => void;
  onDispatched: (payload: { mode: string; trackingNo: string; recipient: string; address?: string | null; body: string }) => void;
}) {
  const { language, t } = useTranslation();
  const isEn = language === "en";

  const [size, setSize] = useState<"A4" | "A5">("A4");
  const [edit, setEdit] = useState(false);
  const [body, setBody] = useState("");
  const [selectedMode, setSelectedMode] = useState<string>(CHANNELS[0].key);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [recipient, setRecipient] = useState("");
  const [address, setAddress] = useState("");

  const updateModeAndContact = (newMode: string, currentRow = row) => {
    setSelectedMode(newMode);
    if (!trackingNumber || trackingNumber.startsWith("TRK") || trackingNumber.startsWith("EM") || trackingNumber.startsWith("SM") || trackingNumber.startsWith("PO") || trackingNumber.startsWith("CR") || trackingNumber.startsWith("SP")) {
      const prefix = newMode === "ईमेल" ? "EM" : newMode === "एसएमएस" ? "SM" : newMode === "टपाल" ? "PO" : "CR";
      setTrackingNumber(`${prefix}${currentRow?.computer_number || Math.floor(100000 + Math.random() * 900000)}MH`);
    }

    if (newMode === "ईमेल") {
      setAddress(currentRow?.senderEmail || "");
    } else if (newMode === "एसएमएस") {
      setAddress(currentRow?.senderMobile || "");
    } else if (newMode === "टपाल" || newMode === "कुरिअर") {
      setAddress(currentRow?.senderAddress || "");
    }
  };

  useEffect(() => {
    if (row) {
      setBody(draftBody(row, language));
      setEdit(false);
      setSize("A4");

      // Auto-select mode: If already dispatched, retain. Otherwise prefer Email if available, then SMS, then Post.
      const matched = getChannel(row.dispatchMode);
      let defaultMode: string;
      if (matched) {
        defaultMode = matched.key;
      } else if (row.dispatchMode && row.dispatchMode !== "—") {
        defaultMode = row.dispatchMode;
      } else if (row.senderEmail) {
        defaultMode = "ईमेल";
      } else if (row.senderMobile) {
        defaultMode = "एसएमएस";
      } else {
        defaultMode = CHANNELS[0].key;
      }

      setSelectedMode(defaultMode);
      const prefix = defaultMode === "ईमेल" ? "EM" : defaultMode === "एसएमएस" ? "SM" : defaultMode === "टपाल" ? "PO" : "CR";
      setTrackingNumber(
        row.trackingRef && row.trackingRef !== "—"
          ? row.trackingRef
          : (row.dispatchedAt ? "" : `${prefix}${row.computer_number || Math.floor(100000 + Math.random() * 900000)}MH`)
      );

      const defaultRecipient = row.senderName || (row.sentTo && row.sentTo !== "—" ? row.sentTo : row.senderDetails);
      setRecipient(defaultRecipient || "");

      if (defaultMode === "ईमेल") {
        setAddress(row.senderEmail || "");
      } else if (defaultMode === "एसएमएस") {
        setAddress(row.senderMobile || "");
      } else {
        setAddress(row.senderAddress || "");
      }
    }
  }, [row, language]);

  return (
    <Dialog open={Boolean(row)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-sm">
            {t("dispatch.dialogTitle")} — {row?.reference}
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {(["A4", "A5"] as const).map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={size === s ? "default" : "outline"}
                  className="h-7 px-3 text-xs"
                  onClick={() => setSize(s)}
                >
                  {s === "A4" ? t("dispatch.sizeA4") : t("dispatch.sizeA5")}
                </Button>
              ))}
              <Button size="sm" variant="outline" className="h-7 gap-1 px-3 text-xs" onClick={() => setEdit((v) => !v)}>
                <Pencil className="size-3" /> {edit ? t("dispatch.btnPreview") : t("dispatch.btnEditDraft")}
              </Button>
              <Button size="sm" variant="ghost" className="h-7 gap-1 px-3 text-xs" onClick={() => window.print()}>
                <Printer className="size-3" /> {t("dispatch.btnPrint")}
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-4">
              {edit ? (
                <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={20} className="font-sans text-sm" />
              ) : (
                <div
                  className="mx-auto bg-card p-10 text-primary shadow-card"
                  style={{ width: "100%", maxWidth: size === "A4" ? "620px" : "460px", minHeight: size === "A4" ? "740px" : "540px" }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex size-16 shrink-0 items-center justify-center rounded border border-primary/40 text-center text-[9px] font-semibold leading-tight">
                      {isEn ? (
                        <>
                          Punyashlok
                          <br />300
                        </>
                      ) : (
                        <>
                          पुण्यश्लोक
                          <br />३००
                        </>
                      )}
                    </div>
                    <div className="flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-primary/50 text-center text-[8px] font-semibold leading-tight">
                      {isEn ? (
                        <>
                          Minister
                          <br />Govt. of Maharashtra
                        </>
                      ) : (
                        <>
                          मंत्री
                          <br />महाराष्ट्र राज्य
                        </>
                      )}
                    </div>
                    <div className="text-right text-[11px] leading-tight">
                      <p className="font-bold">{t("dispatch.govMinister")}</p>
                      <p className="font-bold">{t("dispatch.govDept")}</p>
                      <p>{t("dispatch.govState")}</p>
                      <p>{t("dispatch.govAddress")}</p>
                      <p className="italic">www.maharashtra.gov.in</p>
                      <p className="mt-1">{t("dispatch.govDate")}</p>
                    </div>
                  </div>

                  <p className="mt-8 whitespace-pre-wrap text-justify text-[12.5px] leading-[2]">{body}</p>

                  <p className="mt-8 text-right text-[12.5px] font-semibold">{t("dispatch.signatory")}</p>

                  <div className="mt-8 text-[12.5px] leading-relaxed">
                    <p>{t("dispatch.to")}</p>
                    <p className="font-medium">{recipient || row?.senderName || (row?.sentTo && row?.sentTo !== "—" ? row?.sentTo : row?.senderDetails)}</p>
                    {address ? (
                      <p className="text-muted-foreground text-xs font-mono">{address}</p>
                    ) : (
                      <>
                        {row?.senderAddress && <p className="text-muted-foreground text-xs">{row.senderAddress}</p>}
                        {(row?.senderEmail || row?.senderMobile) && (
                          <p className="text-muted-foreground text-[11px] font-mono">
                            {row.senderMobile ? `Mob: ${row.senderMobile}` : ''}
                            {row.senderMobile && row.senderEmail ? ' | ' : ''}
                            {row.senderEmail ? `Email: ${row.senderEmail}` : ''}
                          </p>
                        )}
                      </>
                    )}
                    <p className="font-mono text-xs">{row?.computer_number || row?.reference}</p>
                    {row?.currentFileNumber && row?.currentFileNumber !== "—" && (
                      <p>{t("dispatch.fileNo")} {row?.currentFileNumber}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3.5">
            {row?.dispatchedAt && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-primary">{t("dispatch.btnDispatched")}</span>
                  <Badge variant="outline" className="text-[10px]">{fmtDate(row.dispatchedAt)}</Badge>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {isEn ? "You can update the dispatch mode and tracking number below." : "खालील प्रेषण पद्धत व ट्रॅकिंग क्रमांक अद्यतनित करू शकता."}
                </p>
              </div>
            )}

            <div>
              <Label className="mb-1.5 block text-xs font-medium text-muted-foreground">{t("dispatch.channelLabel")}</Label>
              <div className="grid grid-cols-2 gap-2">
                {CHANNELS.map((c) => {
                  const channelLabel = isEn ? c.enKey : c.key;
                  const isSelected = selectedMode === c.key || (c.key === "ईमेल" && selectedMode === "ई-मेल");
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => updateModeAndContact(c.key)}
                      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs transition-colors ${isSelected
                        ? "border-primary bg-primary/10 text-primary font-medium"
                        : "border-border hover:bg-accent text-muted-foreground"
                        }`}
                    >
                      <c.icon className="size-3.5" /> {channelLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label className="text-xs font-medium text-muted-foreground">{t("dispatch.trackingNoLabel")}</Label>
                <button
                  type="button"
                  onClick={() => {
                    const prefix = selectedMode === "ईमेल" || selectedMode === "ई-मेल" ? "EM" : selectedMode === "एसएमएस" ? "SM" : selectedMode === "टपाल" ? "PO" : "CR";
                    setTrackingNumber(`${prefix}${row?.computer_number || Math.floor(100000 + Math.random() * 900000)}MH`);
                  }}
                  className="text-[11px] text-primary hover:underline"
                >
                  {isEn ? "Auto Generate" : "नवीन क्र."}
                </button>
              </div>
              <Input
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                className="h-9 font-mono text-xs"
                placeholder={t("dispatch.trackingNoPlaceholder")}
              />
            </div>

            <div>
              <Label className="mb-1.5 block text-xs font-medium text-muted-foreground">{t("dispatch.colRecipient")}</Label>
              <Input
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="h-9 text-xs"
                placeholder={t("dispatch.recipientPlaceholder")}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {selectedMode === "एसएमएस"
                    ? t("dispatch.mobileNumber")
                    : selectedMode === "ईमेल" || selectedMode === "ई-मेल"
                      ? t("dispatch.emailAddress")
                      : t("dispatch.postalAddress")}
                </Label>
                <div className="flex items-center gap-1.5">
                  {row?.senderEmail && selectedMode !== "ईमेल" && (
                    <button
                      type="button"
                      onClick={() => updateModeAndContact("ईमेल")}
                      className="text-[10px] text-primary hover:underline flex items-center gap-0.5"
                    >
                      <Mail className="size-2.5" /> {isEn ? "Use Email" : "ईमेल वापरा"}
                    </button>
                  )}
                  {row?.senderMobile && selectedMode !== "एसएमएस" && (
                    <button
                      type="button"
                      onClick={() => updateModeAndContact("एसएमएस")}
                      className="text-[10px] text-primary hover:underline flex items-center gap-0.5"
                    >
                      <MessageSquare className="size-2.5" /> {isEn ? "Use Mobile" : "मोबाईल वापरा"}
                    </button>
                  )}
                </div>
              </div>

              {/* Quick contact select bar */}
              {(row?.senderEmail || row?.senderMobile || row?.senderAddress) && (
                <div className="mb-2 p-2 rounded-md bg-muted/40 border border-border/60 text-[11px] space-y-1">
                  <span className="font-semibold text-muted-foreground block text-[10px] uppercase tracking-wider">
                    {isEn ? "Sender Outward Contact:" : "प्रेषक जावक संपर्क:"}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {row?.senderEmail ? (
                      <button
                        type="button"
                        onClick={() => updateModeAndContact("ईमेल")}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono transition-colors ${
                          selectedMode === "ईमेल"
                            ? "bg-primary/10 border-primary text-primary font-medium"
                            : "bg-background border-border hover:border-primary/50 text-foreground"
                        }`}
                        title={isEn ? "Click to dispatch via Email" : "ईमेलने पाठवण्यासाठी क्लिक करा"}
                      >
                        <Mail className="size-2.5 shrink-0 text-blue-500" />
                        <span>{row.senderEmail}</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-muted-foreground italic">
                        {isEn ? "Email: Not Available" : "ईमेल: उपलब्ध नाही"}
                      </span>
                    )}

                    {row?.senderMobile ? (
                      <button
                        type="button"
                        onClick={() => updateModeAndContact("एसएमएस")}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono transition-colors ${
                          selectedMode === "एसएमएस"
                            ? "bg-primary/10 border-primary text-primary font-medium"
                            : "bg-background border-border hover:border-primary/50 text-foreground"
                        }`}
                        title={isEn ? "Click to dispatch via SMS" : "मोबाईलने एसएमएस पाठवण्यासाठी क्लिक करा"}
                      >
                        <MessageSquare className="size-2.5 shrink-0 text-emerald-500" />
                        <span>{row.senderMobile}</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-muted-foreground italic">
                        {isEn ? "Mobile: Not Available" : "मोबाईल: उपलब्ध नाही"}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="h-9 text-xs"
                placeholder={
                  selectedMode === "एसएमएस"
                    ? (row?.senderMobile || "+91 98765 43210")
                    : selectedMode === "ईमेल" || selectedMode === "ई-मेल"
                      ? (row?.senderEmail || "officer@dept.gov.in")
                      : (row?.senderAddress || "पत्ता / कार्यालय")
                }
              />
            </div>

            <Button
              className="w-full gap-1.5 text-xs font-medium"
              onClick={() => {
                const finalTracking = trackingNumber.trim() || `TRK${row?.computer_number || Math.floor(100000 + Math.random() * 900000)}MH`;
                onDispatched({
                  mode: selectedMode,
                  trackingNo: finalTracking,
                  recipient: recipient.trim() || (row?.sentTo || row?.senderDetails || (isEn ? "Recipient" : "प्राप्तकर्ता")),
                  address: address.trim() || null,
                  body,
                });
                const modeLabel = getChannelLabel(selectedMode, isEn);
                toast.success(
                  row?.dispatchedAt
                    ? t("dispatch.toastUpdatedSuccess")
                    : t("dispatch.dispatchedSuccess", { ref: row?.reference, channel: modeLabel })
                );
                onClose();
              }}
            >
              <Send className="size-3.5" />
              {row?.dispatchedAt ? t("dispatch.btnUpdateDispatch") : t("dispatch.btnDispatch")}
            </Button>

            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {t("dispatch.infoNote")}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function DispatchDesk() {
  const { language, t } = useTranslation();
  const isEn = language === "en";

  const [kpi, setKpi] = useState({ outgoing: 0, closed: 0, drafts: 0 });
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [mode, setMode] = useState<string>("ALL");
  const [letterScope, setLetterScope] = useState<string>("ALL");
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const [draft, setDraft] = useState<any | null>(null);

  useEffect(() => {
    apiClient.get("/correspondence/dashboard").then(res => {
      if (res.data?.success && res.data.data?.kpi) setKpi(res.data.data.kpi);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    const params: Record<string, any> = { search, page, pageSize: 15 };
    if (letterScope === "OUTWARD") params.type = "OUTWARD";
    else if (letterScope === "INWARD_ACTIVE") {
      params.type = "INWARD";
      params.status = "active";
    }
    apiClient.get("/correspondence/letters", { params })
      .then((res) => {
        if (res.data?.success) {
          const rawRows = res.data.data.rows || res.data.data;
          const mappedRows = rawRows.map((l: any) => {
            const compNo = l.computer_number || l.reference_number || "—";
            const latestDisp = l.Dispatches?.[0] || l.Dispatch || null;
            const senderName = l.sender_name || "—";
            const senderAddress = l.sender_address || latestDisp?.recipient_address || null;
            const senderText = senderAddress ? `${senderName} (${senderAddress})` : senderName;
            const sentTo = [l.sent_to_name, l.sent_to_department].filter(Boolean).join(" - ") || "—";
            const currentlyWith = [l.currently_with_name, l.currently_with_department].filter(Boolean).join(" - ") || "—";
            const currentFileNo = l.current_file_number || "—";
            const actionTaken = l.action_taken_by_department || "—";
            const categoryName = l.subcategory || l.primary_category || (l.Category ? l.Category.name : "—");

            const senderMobile = l.sender_mobile && l.sender_mobile !== "—" && l.sender_mobile !== "Not Available"
              ? l.sender_mobile
              : null;
            const senderEmail = l.sender_email && l.sender_email !== "—" && l.sender_email !== "Not Available"
              ? l.sender_email
              : null;

            return {
              id: l.id,
              computer_number: compNo,
              reference: compNo,
              inwardNo: compNo,
              currentFileNumber: currentFileNo,
              subject: l.subject,
              senderName,
              senderDetails: senderText,
              senderMobile,
              senderEmail,
              senderAddress: l.sender_address || latestDisp?.recipient_address || null,
              sentTo,
              currentlyWith,
              actionTaken,
              category: categoryName,
              status: l.status === 'PENDING' ? 'प्रलंबित' : l.status === 'DISPATCHED' || l.status === 'RESOLVED' || l.status === 'Closed' ? 'निकाली' : l.status === 'IN_PROGRESS' ? 'प्रक्रियेत' : (l.status || 'नोंदणीकृत'),
              dispatchId: latestDisp?.id || null,
              dispatchMode: latestDisp?.dispatch_mode || l.dispatch_mode || null,
              trackingRef: latestDisp?.tracking_number || l.tracking_number || null,
              dispatchNumber: latestDisp?.dispatch_number || null,
              deliveryStatus: latestDisp?.delivery_status || null,
              dispatchedAt: latestDisp ? (latestDisp.dispatch_date || latestDisp.createdAt) : (l.status === 'RESOLVED' || l.status === 'DISPATCHED' ? l.updatedAt : null),
              dueAt: l.due_date || new Date().toISOString(),
              receivedAt: l.received_date || l.createdAt,
            };
          });
          setRows(mappedRows);
          setTotal(res.data.data.total ?? mappedRows.length);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [search, filters, page, tick, letterScope]);

  const columns: Column<any>[] = [
    {
      key: "computer_number",
      header: t("dispatch.colCompNo"),
      render: (r) => (
        <div className="min-w-0">
          <button type="button" onClick={() => setDraft(r)} className="font-mono text-xs font-semibold text-primary hover:underline">
            {r.computer_number}
          </button>
          {r.currentFileNumber && r.currentFileNumber !== "—" && (
            <span className="block text-[11px] text-muted-foreground font-mono truncate max-w-44">
              {r.currentFileNumber}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "subject",
      header: t("dispatch.colSubject"),
      className: "max-w-72",
      render: (r) => (
        <div className="min-w-0 space-y-1">
          <span className="line-clamp-2 text-xs font-medium leading-relaxed">{r.subject}</span>
          {r.category && r.category !== "—" && (
            <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-normal text-muted-foreground border-primary/20">
              {r.category}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: "sentTo",
      header: t("dispatch.colRecipient"),
      className: "max-w-64",
      render: (r) => (
        <div className="min-w-0 text-xs space-y-1">
          <span className="line-clamp-2 font-medium">{r.senderName || (r.sentTo && r.sentTo !== "—" ? r.sentTo : r.senderDetails)}</span>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            {r.senderEmail && (
              <span className="inline-flex items-center gap-0.5 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300">
                <Mail className="size-2.5 shrink-0" />
                <span className="truncate max-w-[130px]">{r.senderEmail}</span>
              </span>
            )}
            {r.senderMobile && (
              <span className="inline-flex items-center gap-0.5 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <MessageSquare className="size-2.5 shrink-0" />
                <span>{r.senderMobile}</span>
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "currentlyWith",
      header: t("dispatch.colCurrentlyWith"),
      className: "max-w-56",
      render: (r) => (
        <div className="min-w-0 text-xs">
          <span className="line-clamp-2 text-muted-foreground">{r.currentlyWith}</span>
        </div>
      ),
    },
    { key: "status", header: t("dispatch.colStatus"), render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "dispatchMode",
      header: t("dispatch.colMode"),
      render: (r) => {
        const modeVal = r.dispatchMode;
        if (!modeVal || modeVal === "—") return <span className="text-xs text-muted-foreground">—</span>;
        const channelObj = getChannel(modeVal);
        const Icon = channelObj?.icon;
        const label = getChannelLabel(modeVal, isEn);
        return (
          <Badge variant="outline" className="text-[11px] font-normal bg-muted/30 gap-1.5 inline-flex items-center">
            {Icon && <Icon className="size-3 text-muted-foreground" />}
            <span>{label}</span>
          </Badge>
        );
      },
    },
    {
      key: "trackingRef",
      header: t("dispatch.colTracking"),
      render: (r) =>
        r.trackingRef && r.trackingRef !== "—" ? (
          <div className="space-y-1">
            <Badge variant="outline" className="font-mono text-[11px] font-semibold text-primary border-primary/20 bg-primary/5">
              {r.trackingRef}
            </Badge>
            {r.dispatchId && (
              <Select
                value={r.deliveryStatus || "DISPATCHED"}
                onValueChange={(val) => {
                  apiClient
                    .put(`/correspondence/dispatches/${r.dispatchId}`, { delivery_status: val })
                    .then(() => {
                      toast.success(isEn ? `Delivery status: ${val}` : `रवानगी स्थिती अद्ययावत: ${val}`);
                      setTick((v) => v + 1);
                    })
                    .catch(() => toast.error("Update failed"));
                }}
              >
                <SelectTrigger className="h-6 w-28 text-[10px] px-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PREPARED">PREPARED</SelectItem>
                  <SelectItem value="DISPATCHED">DISPATCHED</SelectItem>
                  <SelectItem value="IN_TRANSIT">IN_TRANSIT</SelectItem>
                  <SelectItem value="DELIVERED">DELIVERED</SelectItem>
                  <SelectItem value="RETURNED">RETURNED</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "dispatchedAt",
      header: t("dispatch.colDispatchDate"),
      render: (r) => <span className="text-xs tabular-nums">{r.dispatchedAt ? fmtDate(r.dispatchedAt) : "—"}</span>,
    },
    {
      key: "action",
      header: t("dispatch.colAction"),
      align: "right",
      render: (r) => (
        <Button
          size="sm"
          variant={r.dispatchedAt ? "ghost" : "default"}
          className="h-7 gap-1 text-xs"
          onClick={() => setDraft(r)}
        >
          <Send className="size-3" /> {r.dispatchedAt ? t("dispatch.btnViewDraft") : t("dispatch.btnDraftAndDispatch")}
        </Button>
      ),
    },
  ];

  const displayedRows = mode === "ALL"
    ? rows
    : rows.filter((r) => {
      if (!r.dispatchMode) return false;
      if (r.dispatchMode === mode) return true;
      if (mode === "ईमेल" && (r.dispatchMode === "ई-मेल" || r.dispatchMode === "Email")) return true;
      if (mode === "टपाल" && (r.dispatchMode === "स्पीड पोस्ट" || r.dispatchMode === "Post")) return true;
      return false;
    });

  return (
    <>
      <PageHeader
        title={t("dispatch.title")}
        subtitle={t("dispatch.subtitle")}
        breadcrumbs={[
          { label: t("dispatch.breadcrumbHome"), href: "/dashboard" },
          { label: t("dispatch.breadcrumbLetters"), href: "/letters" },
          { label: t("dispatch.breadcrumbDispatch") },
        ]}
      />
      <div className="space-y-3 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label={t("dispatch.kpiOutward")} value={kpi.outgoing} tone="primary" />
          <KpiCard label={t("dispatch.kpiPending")} value={rows.filter((r) => !r.dispatchedAt).length} tone="warning" />
          <KpiCard label={t("dispatch.kpiClosed")} value={kpi.closed} tone="success" />
          <KpiCard label={t("dispatch.kpiDrafts")} value={kpi.drafts} />
        </div>
        <FilterBar
          search={search}
          onSearch={setSearch}
          placeholder={t("dispatch.searchPlaceholder")}
          values={filters}
          onChange={(k, v) => setFilters((p) => ({ ...p, [k]: v }))}
          onReset={() => {
            setFilters({});
            setSearch("");
            setMode("ALL");
          }}
          extra={
            <div className="flex flex-wrap items-center gap-2">
              <Select value={letterScope} onValueChange={(v) => { setLetterScope(v); setPage(1); }}>
                <SelectTrigger className="h-8 w-44 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">{isEn ? "All Letters (Inward + Outward)" : "सर्व पत्रे (आवक + जावक)"}</SelectItem>
                  <SelectItem value="INWARD_ACTIVE" className="text-xs">{isEn ? "Inward Active (Need Reply)" : "आवक सक्रिय (उत्तर प्रलंबित)"}</SelectItem>
                  <SelectItem value="OUTWARD" className="text-xs">{isEn ? "Outward Only" : "फक्त जावक"}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger className="h-8 w-40 text-xs">
                  <SelectValue placeholder={t("dispatch.allModes")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">
                    <span>{t("dispatch.allModes")}</span>
                  </SelectItem>
                  {CHANNELS.map((c) => (
                    <SelectItem key={c.key} value={c.key} className="text-xs">
                      <span>{isEn ? c.enKey : c.key}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        />
        <DataTable
          columns={columns}
          rows={displayedRows}
          total={mode === "ALL" ? total : displayedRows.length}
          page={page}
          pageSize={15}
          loading={loading}
          dense
          onPageChange={setPage}
          rowKey={(r) => r.id}
        />
      </div>
      <DraftDialog
        row={draft}
        onClose={() => setDraft(null)}
        onDispatched={({ mode: selectedMode, trackingNo, recipient, address, body }) => {
          if (draft) {
            const dispNum = draft.dispatchNumber || `DISP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Date.now().toString().slice(-4)}`;
            const finalAddr = address || (selectedMode === "ईमेल" ? draft.senderEmail : selectedMode === "एसएमएस" ? draft.senderMobile : draft.senderAddress) || null;
            apiClient.post(`/correspondence/letters/${draft.id}/dispatch`, {
              dispatch_number: dispNum,
              recipient_name: recipient,
              recipient_address: finalAddr,
              dispatch_mode: selectedMode,
              tracking_number: trackingNo,
              message_body: body,
            }).then(() => {
              setTick((t) => t + 1);
            });
          }
        }}
      />
    </>
  );
}
