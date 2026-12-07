"use client";

import { useEffect, useState, use } from "react";
import { CalendarCheck, Check, FileCheck2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  AiBanner,
  DefinitionList,
  EmptyState,
  LoadingRows,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/en/primitives";
import { fmtDate, fmtDateTime } from "@/lib/en/format";
import { useDbVersion } from "@/lib/en/use-db";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";
import { useRouter } from "next/navigation";

export default function MeetingDetail({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const meetingId = resolvedParams.id;
  
  const version = useDbVersion();
  const { language } = useTranslation();
  const router = useRouter();
  
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [mom, setMom] = useState("");
  const [reason, setReason] = useState("");
  const [summary, setSummary] = useState<string | null>(null);

  const fetchMeeting = () => {
    setLoading(true);
    apiClient.get(`/meetings/${meetingId}`).then((res) => {
      if (res.data.success) {
        setData(res.data.data);
      }
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  };

  useEffect(() => {
    fetchMeeting();
  }, [meetingId, version]);

  const handleUpdateStatus = (status: string, additionalReason?: string) => {
    apiClient.put(`/meetings/${meetingId}/status`, { status, reason: additionalReason }).then((res) => {
      if (res.data.success) {
        toast.success(language === "en" ? "Status updated" : "स्थिती अद्ययावत केली");
        fetchMeeting();
      } else {
        toast.error(res.data.message || "Failed to update status");
      }
    }).catch(() => {
      toast.error("Error updating status");
    });
  };

  const handleSaveMom = (action: string) => {
    if (!mom.trim()) {
      toast.error(language === "en" ? "MoM text is required" : "इतिवृत्ताचा मजकूर आवश्यक आहे.");
      return;
    }
    // Assume we have an endpoint for this, we will need to create it if it doesn't exist
    // POST /meetings/:id/mom
    apiClient.post(`/meetings/${meetingId}/mom`, { content: mom, action }).then((res) => {
       if(res.data.success) {
         toast.success(language === "en" ? "MoM saved." : "इतिवृत्त जतन झाले.");
         setMom("");
         fetchMeeting();
       } else {
         toast.error(res.data.message || "Failed to save MoM");
       }
    }).catch(() => {
       toast.error("Error saving MoM");
    });
  };
  
  const handleMarkAttendance = (participantId: string, present: boolean) => {
    apiClient.post(`/meetings/${meetingId}/attendance`, { participantId, present }).then((res) => {
      if(res.data.success) {
        toast.success("Attendance updated");
        fetchMeeting();
      }
    });
  };

  if (loading) return <div className="p-4 sm:p-6"><LoadingRows rows={8} cols={4} /></div>;
  if (!data || !data.meeting)
    return (
      <div className="p-4 sm:p-6">
        <EmptyState title="बैठक आढळली नाही" description="संदर्भ क्रमांक तपासा अथवा नोंदवहीत परत जा." />
      </div>
    );

  const m = data.meeting;
  const latestMom = data.mom && data.mom.length > 0 ? data.mom[data.mom.length - 1] : null;

  return (
    <>
      <PageHeader
        title={m.title}
        subtitle={`${m.reference} · ${fmtDateTime(m.scheduledAt)} · ${m.venue}`}
        breadcrumbs={[
          { label: "मुख्यपृष्ठ", href: "/dashboard" },
          { label: "बैठक नोंदवही", href: "/meetings" },
          { label: m.reference },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={m.status} />
            <StatusBadge status={`इतिवृत्त: ${m.momStatus}`} />
          </div>
        }
      />
      <div className="grid gap-4 p-4 sm:p-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <SectionCard title="बैठक माहिती">
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{m.purpose || "—"}</p>
            <div className="mt-4">
              <DefinitionList
                items={[
                  { label: "अध्यक्ष", value: m.chairNameMr },
                  { label: "विभाग", value: m.departmentNameMr },
                  { label: "कालावधी", value: `${m.durationMin || 0} मिनिटे` },
                  { label: "सहभागी", value: String(m.participantCount) },
                  { label: "दिनांक", value: fmtDate(m.scheduledAt) },
                ]}
              />
            </div>
          </SectionCard>

          <SectionCard title="कार्यक्रमपत्रिका" description={`${data.agenda?.length || 0} विषय`}>
            {(!data.agenda || data.agenda.length === 0) ? (
              <EmptyState title="कार्यक्रमपत्रिका अद्याप तयार नाही" />
            ) : (
              <ol className="space-y-2">
                {data.agenda.map((a: any) => (
                  <li key={a.id} className="rounded-md border border-border p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {a.serial}. {a.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{a.discussion || "—"}</p>
                        {a.decision ? (
                          <p className="mt-1 text-xs"><span className="font-medium">निर्णय:</span> {a.decision}</p>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{a.presenter}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>

          <SectionCard title="उपस्थिती नोंद" description={`${data.participants?.length || 0} आमंत्रित`}>
            {(!data.participants || data.participants.length === 0) ? (
              <EmptyState title="सहभागी नोंदविलेले नाहीत" />
            ) : (
              <div className="divide-y divide-border">
                {data.participants.map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {p.name} {p.isChair ? <span className="text-[11px] text-primary">(अध्यक्ष)</span> : null}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {p.designation} · {p.organisation}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <StatusBadge status={p.attendance} />
                      <Button size="icon" variant="outline" className="size-7" onClick={() => handleMarkAttendance(p.id, true)}>
                        <Check className="size-3.5" />
                      </Button>
                      <Button size="icon" variant="outline" className="size-7" onClick={() => handleMarkAttendance(p.id, false)}>
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="इतिवृत्त (MoM)" description={latestMom ? `आवृत्ती ${latestMom.version} · ${latestMom.status}` : "अद्याप नोंद नाही"}>
            {latestMom ? (
              <div className="mb-3 rounded-md bg-muted/50 p-3 text-xs leading-relaxed whitespace-pre-wrap">{latestMom.content}</div>
            ) : null}
            <Label className="mb-1.5 block text-xs font-medium text-muted-foreground">नवीन आवृत्ती</Label>
            <Textarea value={mom} onChange={(e) => setMom(e.target.value)} rows={5} className="text-sm" placeholder="इतिवृत्ताचा मजकूर…" />
            <div className="mt-3 flex flex-wrap gap-2">
              {(["draft", "submit", "approve"] as const).map((a) => (
                <Button
                  key={a}
                  size="sm"
                  variant={a === "approve" ? "default" : "outline"}
                  className="gap-1"
                  onClick={() => handleSaveMom(a)}
                >
                  <FileCheck2 className="size-3.5" />
                  {a === "draft" ? "मसुदा जतन" : a === "submit" ? "मंजुरीसाठी" : "मंजूर करा"}
                </Button>
              ))}
            </div>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard title="बैठक स्थिती">
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" variant="outline" className="gap-1" onClick={() => handleUpdateStatus("पुष्टी")}>
                <CalendarCheck className="size-3.5" /> पुष्टी
              </Button>
              <Button size="sm" onClick={() => handleUpdateStatus("पूर्ण")}>
                पूर्ण
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleUpdateStatus("स्थगित", reason)}>
                स्थगित
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (!reason.trim()) {
                    toast.error(language === "en" ? "Enter cancellation reason" : "रद्द करण्याचे कारण नोंदवा.");
                    return;
                  }
                  handleUpdateStatus("रद्द", reason);
                  setReason("");
                }}
              >
                रद्द
              </Button>
            </div>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="कारण" className="mt-2 h-9 text-sm" />
          </SectionCard>

          <SectionCard title="संबंधित ATR" description={`${data.atr?.length || 0} कार्यवाही मुद्दे`}>
            {(!data.atr || data.atr.length === 0) ? (
              <EmptyState title="ATR नोंदी नाहीत" />
            ) : (
              <ul className="space-y-2">
                {data.atr.map((a: any) => (
                  <li key={a.id} className="rounded-md border border-border px-2 py-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium">{a.action}</span>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">मुदत: {fmtDate(a.dueAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title="AI सारांश"
            actions={
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-xs"
                onClick={() => setSummary("सारांश तयार केला गेला आहे.")}
              >
                <Sparkles className="size-3" /> सारांश
              </Button>
            }
          >
            <AiBanner />
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{summary ?? "सारांश तयार करण्यासाठी वरील बटण वापरा."}</p>
          </SectionCard>

          <SectionCard title="लेखापरीक्षण नोंदी">
            {(!data.audit || data.audit.length === 0) ? (
              <EmptyState title="नोंदी नाहीत" />
            ) : (
              <div className="divide-y divide-border text-xs">
                {data.audit.map((a: any) => (
                  <div key={a.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="truncate">{a.summary}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">{fmtDateTime(a.at)}</span>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </>
  );
}
