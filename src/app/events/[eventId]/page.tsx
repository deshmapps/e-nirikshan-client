"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, FileText, ImageIcon, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DefinitionList,
  EmptyState,
  LoadingRows,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/en/primitives";
import { fmtDateTime, fmtNum } from "@/lib/en/format";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";

type EventData = any;

export default function EventDetail() {
  const { eventId } = useParams<{ eventId: string }>();
  const router = useRouter();
  const { language } = useTranslation();
  const en = language === "en";

  const [event, setEvent] = useState<EventData | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<{ name: string; mime: string; url: string } | null>(null);
  const [deciding, setDeciding] = useState(false);

  useEffect(() => {
    if (!eventId) return;
    setLoading(true);
    apiClient.get(`/events/${eventId}`)
      .then((res) => {
        if (res.data?.success) setEvent(res.data.data);
        else setEvent(null);
      })
      .catch(() => setEvent(null))
      .finally(() => setLoading(false));
  }, [eventId]);

  async function decide(status: string, label: string) {
    if (note.trim().length < 5) {
      toast.error(en ? "Please enter at least 5 characters for the note." : "कृपया निर्णयासाठी किमान ५ अक्षरांची टिप्पणी नोंदवा.");
      return;
    }
    setDeciding(true);
    try {
      const res = await apiClient.put(`/events/${eventId}`, { status, approvalNote: note.trim() });
      if (res.data?.success) {
        setEvent(res.data.data);
        setNote("");
        toast.success(en ? `${label} — saved successfully` : `${label} — नोंद यशस्वी`);
      }
    } catch {
      toast.error(en ? "An error occurred." : "त्रुटी आली.");
    } finally {
      setDeciding(false);
    }
  }

  if (loading) return <LoadingRows rows={8} cols={4} />;

  if (!event) return (
    <div className="p-4 sm:p-6">
      <EmptyState
        title={en ? "Programme not found" : "कार्यक्रम आढळला नाही"}
        description={en ? "Check the reference number or go back to the list." : "संदर्भ क्रमांक तपासा अथवा यादीत परत जा."}
      />
    </div>
  );

  return (
    <>
      <PageHeader
        title={event.title}
        subtitle={`${event.reference || ""} · ${event.organiser || ""}`}
        breadcrumbs={[
          { label: en ? "Home" : "मुख्यपृष्ठ", href: "/dashboard" },
          { label: en ? "Events" : "शासकीय कार्यक्रम", href: "/events" },
          { label: event.reference || (en ? "Detail" : "तपशील") },
        ]}
        actions={
          <Button variant="outline" size="sm" className="gap-1" asChild>
            <Link href="/events">
              <ArrowLeft className="size-3.5" /> {en ? "Back to List" : "यादीकडे परत"}
            </Link>
          </Button>
        }
      />

      <div className="grid gap-3 p-4 sm:p-6 lg:grid-cols-3">
        {/* ─── Main Content ─── */}
        <div className="space-y-3 lg:col-span-2">
          <SectionCard title={en ? "Programme Details" : "कार्यक्रम तपशील"}>
            <DefinitionList
              items={[
                { label: en ? "Status" : "स्थिती", value: <StatusBadge status={event.status} /> },
                { label: en ? "Priority" : "प्राधान्य", value: <StatusBadge status={event.priority} /> },
                { label: en ? "District" : "जिल्हा", value: event.districtNameMr },
                { label: en ? "Venue" : "स्थळ", value: event.venue },
                { label: en ? "Date & Time" : "दिनांक व वेळ", value: fmtDateTime(event.scheduledAt) },
                { label: en ? "Chief Guest" : "प्रमुख उपस्थिती", value: event.majorPresence || "—" },
                { label: en ? "Organiser" : "आयोजक", value: event.organiser || "—" },
              ]}
            />
            {event.approvalNote && (
              <p className="mt-4 rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{en ? "Approval Note: " : "मंजुरी टिप्पणी: "}</span>
                {event.approvalNote}
              </p>
            )}
          </SectionCard>

          {/* Itinerary */}
          <SectionCard
            title={en ? "Programme Itinerary" : "कार्यक्रमपत्रिका"}
            description={en ? "Scheduled activities in order" : "वेळापत्रकानुसार नियोजित बाबी"}
          >
            <EmptyState
              title={en ? "Itinerary not finalized" : "कार्यक्रमपत्रिका अद्याप निश्चित नाही"}
            />
          </SectionCard>

          {/* Attachments */}
          <SectionCard
            title={en ? "Attached Documents" : "संलग्न दस्तऐवज"}
            description={en ? "Images / PDF documents added at registration" : "नोंदणीवेळी जोडलेली प्रतिमा / PDF कागदपत्रे"}
          >
            <EmptyState title={en ? "No documents attached" : "कोणतेही दस्तऐवज जोडलेले नाहीत"} />
          </SectionCard>

          {/* Audit log placeholder */}
          <SectionCard title={en ? "Audit Trail" : "लेखापरीक्षण नोंदी"}>
            <EmptyState title={en ? "No records" : "नोंदी नाहीत"} />
          </SectionCard>
        </div>

        {/* ─── Decision Sidebar ─── */}
        <div className="space-y-3">
          <SectionCard
            title={en ? "Record Decision" : "निर्णय नोंदवा"}
            description={en ? "Every decision is saved in the audit log." : "प्रत्येक निर्णय लेखापरीक्षण नोंदीत जतन होतो"}
          >
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={4}
              placeholder={en ? "Note / Remarks…" : "टिप्पणी / शेरा…"}
              className="text-sm"
            />
            <div className="mt-3 grid gap-2">
              <Button size="sm" variant="outline" className="gap-1" disabled={deciding}
                onClick={() => decide("छाननीत", en ? "Sent for review" : "छाननीस पाठविले")}>
                <Clock className="size-3.5" /> {en ? "Send for Review" : "छाननीस पाठवा"}
              </Button>
              <Button size="sm" className="gap-1" disabled={deciding}
                onClick={() => decide("मंजूर", en ? "Approved" : "मंजूर")}>
                <CheckCircle2 className="size-3.5" /> {en ? "Approve" : "मंजूर करा"}
              </Button>
              <Button size="sm" variant="outline" className="gap-1" disabled={deciding}
                onClick={() => decide("नियोजित", en ? "Scheduled" : "नियोजित")}>
                {en ? "Fix on Calendar" : "दिनदर्शिकेत निश्चित करा"}
              </Button>
              <Button size="sm" variant="outline" className="gap-1" disabled={deciding}
                onClick={() => decide("पूर्ण", en ? "Completed" : "पूर्ण")}>
                {en ? "Mark as Completed" : "पूर्ण म्हणून नोंदवा"}
              </Button>
              <Button size="sm" variant="outline" className="gap-1 text-destructive" disabled={deciding}
                onClick={() => decide("नाकारलेले", en ? "Rejected" : "नाकारले")}>
                <XCircle className="size-3.5" /> {en ? "Reject" : "नाकारा"}
              </Button>
              <Button size="sm" variant="outline" className="gap-1 text-destructive" disabled={deciding}
                onClick={() => decide("रद्द", en ? "Cancelled" : "रद्द")}>
                {en ? "Cancel Programme" : "रद्द करा"}
              </Button>
            </div>
          </SectionCard>

          {/* Quick Info Card */}
          <SectionCard title={en ? "Quick Info" : "संक्षिप्त माहिती"}>
            <DefinitionList
              items={[
                { label: en ? "Reference" : "संदर्भ क्र.", value: <span className="font-mono text-xs text-primary">{event.reference || "—"}</span> },
                { label: en ? "Created" : "नोंदणी दि.", value: fmtDateTime(event.createdAt) },
                { label: en ? "Last Updated" : "अद्ययावत दि.", value: fmtDateTime(event.updatedAt) },
              ]}
            />
          </SectionCard>
        </div>
      </div>

      {/* ─── Preview Dialog ─── */}
      <Dialog open={Boolean(preview)} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              {preview?.mime.startsWith("image/") ? <ImageIcon className="size-4" /> : <FileText className="size-4" />}
              {preview?.name}
            </DialogTitle>
          </DialogHeader>
          {preview && (
            preview.mime.startsWith("image/") ? (
              <img src={preview.url} alt={preview.name} className="max-h-[70vh] w-full rounded-lg object-contain" />
            ) : (
              <iframe src={preview.url} title={preview.name} className="h-[70vh] w-full rounded-lg border border-border" />
            )
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
