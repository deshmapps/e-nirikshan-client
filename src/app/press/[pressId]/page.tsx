"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  FileText,
  Send,
  Sparkles,
  Undo2,
  Printer,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  DefinitionList,
  EmptyState,
  LoadingRows,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/en/primitives";
import { fmtDateTime } from "@/lib/en/format";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";
import { type PressReleaseItem } from "../page";

export default function PressDetail() {
  const { pressId } = useParams<{ pressId: string }>();
  const router = useRouter();
  const { language } = useTranslation();
  const en = language === "en";

  const [press, setPress] = useState<PressReleaseItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [deciding, setDeciding] = useState(false);

  const fetchPressDetail = useCallback(async () => {
    if (!pressId) return;
    setLoading(true);
    try {
      const res = await apiClient.get(`/press/${pressId}`);
      if (res.data?.success && res.data?.data) {
        setPress(res.data.data);
      } else {
        setPress(null);
      }
    } catch (err) {
      console.error("Failed to load press release:", err);
      setPress(null);
    } finally {
      setLoading(false);
    }
  }, [pressId]);

  useEffect(() => {
    fetchPressDetail();
  }, [fetchPressDetail]);

  const handleAction = async (newStatus: string, labelText: string) => {
    if (!press) return;
    setDeciding(true);
    try {
      const payload: Record<string, string> = { status: newStatus };
      if (note.trim()) {
        payload.reviewNote = note.trim();
      }

      const res = await apiClient.put(`/press/${press.id}`, payload);
      if (res.data?.success && res.data?.data) {
        setPress(res.data.data);
        setNote("");
        toast.success(
          en ? `${labelText} — status updated!` : `${labelText} — स्थिती यशस्वीरित्या अद्ययावत केली!`
        );
      }
    } catch (err) {
      console.error("Failed to update status:", err);
      toast.error(en ? "Failed to update status" : "स्थिती बदलण्यात अडचण आली");
    } finally {
      setDeciding(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6">
        <LoadingRows rows={6} cols={3} />
      </div>
    );
  }

  if (!press) {
    return (
      <div className="p-4 sm:p-6">
        <EmptyState
          title={en ? "Press Release Not Found" : "प्रसिद्धीपत्रक आढळले नाही"}
          description={
            en
              ? "The requested press release could not be found or has been removed."
              : "विनंती केलेले प्रसिद्धीपत्रक आढळले नाही अथवा काढून टाकण्यात आले आहे."
          }
        />
        <div className="mt-4 flex justify-center">
          <Button variant="outline" size="sm" asChild>
            <Link href="/press">
              <ArrowLeft className="size-3.5 mr-1" />
              <span>{en ? "Back to Press List" : "यादीकडे परत"}</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={press.title}
        subtitle={`${press.reference} · ${press.location || (en ? "Mumbai" : "मुंबई")} · ${
          press.language === "Marathi" ? (en ? "Marathi" : "मराठी") :
          press.language === "English" ? (en ? "English" : "इंग्रजी") :
          press.language || (en ? "Marathi" : "मराठी")
        }`}
        breadcrumbs={[
          { label: en ? "Home" : "मुख्यपृष्ठ", href: "/dashboard" },
          { label: en ? "Press Releases" : "प्रसिद्धीपत्रके", href: "/press" },
          { label: press.reference },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => window.print()}
            >
              <Printer className="size-3.5" />
              <span>{en ? "Print" : "मुद्रण"}</span>
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" asChild>
              <Link href="/press">
                <ArrowLeft className="size-3.5" />
                <span>{en ? "Back to List" : "यादीकडे परत"}</span>
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-3">
        {/* Main Content Area (2 Cols) */}
        <div className="space-y-4 lg:col-span-2">
          {/* Metadata Card */}
          <SectionCard
            title={en ? "Announcement Summary" : "प्रसिद्धीपत्रक तपशील"}
            description={en ? "Registration and category metadata" : "नोंद व वर्गवारी तपशील"}
          >
            <DefinitionList
              items={[
                {
                  label: en ? "Status" : "स्थिती",
                  value: <StatusBadge status={press.status} />,
                },
                {
                  label: en ? "Reference Number" : "संदर्भ क्रमांक",
                  value: <span className="font-semibold text-primary">{press.reference}</span>,
                },
                {
                  label: en ? "Language" : "भाषा",
                  value: press.language || (en ? "Marathi" : "मराठी"),
                },
                {
                  label: en ? "Location" : "स्थळ",
                  value: press.location || "—",
                },
                {
                  label: en ? "Date Created" : "नोंद दिनांक",
                  value: fmtDateTime(press.createdAt),
                },
                {
                  label: en ? "Last Updated" : "शेवटचा बदल",
                  value: fmtDateTime(press.updatedAt),
                },
              ]}
            />
          </SectionCard>

          {/* Executive Summary */}
          {press.summary && (
            <SectionCard
              title={en ? "Executive Summary" : "कार्यकारी सारांश"}
              description={en ? "Brief overview for media briefing" : "प्रसार माध्यमांसाठी थोडक्यात सारांश"}
            >
              <p className="text-sm leading-relaxed text-foreground bg-muted/40 p-3 rounded-md border border-border/60">
                {press.summary}
              </p>
            </SectionCard>
          )}

          {/* Official Body Content */}
          <SectionCard
            title={en ? "Official Press Release Text" : "अधिकृत प्रसिद्धीपत्रक मजकूर"}
            description={en ? "Approved release statement" : "प्रकाशनार्थ अधिकृत मसुदा"}
          >
            {press.content ? (
              <div className="rounded-lg border border-border bg-card p-4 sm:p-6">
                <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground space-y-2">
                  {press.content}
                </div>
              </div>
            ) : (
              <p className="text-xs italic text-muted-foreground">
                {en ? "No extended body content provided." : "सविस्तर मजकूर उपलब्ध नाही."}
              </p>
            )}
          </SectionCard>
        </div>

        {/* Right Sidebar: Decision & Approval Actions */}
        <div className="space-y-4">
          <SectionCard
            title={en ? "Editorial Review & Decision" : "संपादकीय निर्णय व कृती"}
            description={en ? "Review status and move across workflow" : "कार्यप्रवाह व मंजुरी निर्णय"}
          >
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-foreground">
                  {en ? "Review / Editorial Note (Optional)" : "संपादकीय टिप्पणी (पर्यायी)"}
                </label>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    en
                      ? "Enter reason or editorial comments..."
                      : "तपासणी टिप्पणी अथवा सूचना नोंदवा..."
                  }
                  rows={3}
                  className="mt-1 text-xs"
                />
              </div>

              <div className="space-y-2 pt-1 border-t">
                {press.status === "मसुदा" && (
                  <Button
                    size="sm"
                    className="w-full gap-1.5"
                    disabled={deciding}
                    onClick={() => handleAction("मंजुरीसाठी", en ? "Submit for Approval" : "मंजुरीसाठी सादर")}
                  >
                    <Send className="size-3.5" />
                    <span>{en ? "Submit for Approval" : "मंजुरीसाठी सादर करा"}</span>
                  </Button>
                )}

                {press.status === "मंजुरीसाठी" && (
                  <>
                    <Button
                      size="sm"
                      className="w-full gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={deciding}
                      onClick={() => handleAction("मंजूर", en ? "Approve" : "मंजूर करा")}
                    >
                      <CheckCircle2 className="size-3.5" />
                      <span>{en ? "Approve Press Note" : "मंजूर करा"}</span>
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full gap-1.5 text-amber-600 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                      disabled={deciding}
                      onClick={() => handleAction("दुरुस्तीसाठी", en ? "Request Revision" : "दुरुस्तीसाठी पाठवा")}
                    >
                      <Undo2 className="size-3.5" />
                      <span>{en ? "Request Revision" : "दुरुस्तीसाठी पाठवा"}</span>
                    </Button>
                  </>
                )}

                {press.status === "मंजूर" && (
                  <>
                    <Button
                      size="sm"
                      className="w-full gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                      disabled={deciding}
                      onClick={() => handleAction("नियोजित", en ? "Schedule" : "नियोजित करा")}
                    >
                      <CalendarClock className="size-3.5" />
                      <span>{en ? "Schedule Release" : "नियोजित करा"}</span>
                    </Button>

                    <Button
                      size="sm"
                      className="w-full gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={deciding}
                      onClick={() => handleAction("प्रकाशित", en ? "Publish" : "प्रकाशित करा")}
                    >
                      <CheckCircle2 className="size-3.5" />
                      <span>{en ? "Publish Now" : "आताच प्रकाशित करा"}</span>
                    </Button>
                  </>
                )}

                {press.status === "नियोजित" && (
                  <Button
                    size="sm"
                    className="w-full gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                    disabled={deciding}
                    onClick={() => handleAction("प्रकाशित", en ? "Publish" : "प्रकाशित करा")}
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>{en ? "Publish Now" : "प्रकाशित करा"}</span>
                  </Button>
                )}

                {press.status !== "संग्रहित" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full gap-1.5 text-muted-foreground hover:text-foreground"
                    disabled={deciding}
                    onClick={() => handleAction("संग्रहित", en ? "Archive" : "संग्रहित करा")}
                  >
                    <Archive className="size-3.5" />
                    <span>{en ? "Archive Release" : "संग्रहित करा"}</span>
                  </Button>
                )}

                {press.status === "संग्रहित" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full gap-1.5"
                    disabled={deciding}
                    onClick={() => handleAction("मसुदा", en ? "Restore to Draft" : "मसुद्यात पुनर्स्थापित करा")}
                  >
                    <Undo2 className="size-3.5" />
                    <span>{en ? "Restore to Draft" : "पुनर्स्थापित करा"}</span>
                  </Button>
                )}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title={en ? "Release Channels" : "वितरण वाहिन्या"}
            description={en ? "Integrated distribution" : "माध्यम संपर्क"}
          >
            <div className="space-y-1.5 text-xs text-muted-foreground">
              <div className="flex items-center justify-between py-1 border-b border-border/50">
                <span>{en ? "Mahasamvad Portal" : "महासंवाद वेब पोर्टल"}</span>
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {press.status === "प्रकाशित" ? (en ? "Live" : "सक्रिय") : (en ? "Queued" : "प्रतीक्षेत")}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-border/50">
                <span>{en ? "Social Media (X / FB)" : "सोशल मीडिया"}</span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {press.status === "प्रकाशित" ? (en ? "Broadcasted" : "प्रसारित") : (en ? "Pending" : "प्रलंबित")}
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span>{en ? "Accredited Media List" : "अधिस्वीकृती पत्रकार यादी"}</span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {press.status === "प्रकाशित" ? (en ? "Dispatched" : "प्रेषित") : (en ? "Ready" : "तयार")}
                </span>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
