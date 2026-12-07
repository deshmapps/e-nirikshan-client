"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, SectionCard } from "@/components/en/primitives";
import { AttachmentUploader } from "@/components/en/AttachmentUploader";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";

export default function NewMeeting() {
  const router = useRouter();
  const { language } = useTranslation();
  const [m, setM] = useState<{ departments: any[], districts: any[] }>({ departments: [], districts: [] });
  const [offs, setOffs] = useState<any[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [f, setF] = useState({
    title: "",
    purpose: "",
    mode: "प्रत्यक्ष",
    venue: "मंत्रालय, मुंबई",
    meetingLink: "",
    chairOfficerId: "",
    departmentId: "",
    districtId: "",
    scheduledAt: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16),
    durationMin: "90",
  });
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    Promise.all([
      apiClient.get('/masters'),
      apiClient.get('/officers')
    ]).then(([resM, resO]) => {
      if (resM.data?.success) setM(resM.data.data);
      if (resO.data?.success) setOffs(resO.data.data);
    }).catch(console.error);
  }, []);

  const modes = [
    { value: "प्रत्यक्ष", labelMr: "प्रत्यक्ष", labelEn: "In-person" },
    { value: "ऑनलाइन", labelMr: "ऑनलाइन", labelEn: "Online" },
    { value: "संमिश्र", labelMr: "संमिश्र", labelEn: "Hybrid" }
  ];

  async function submit() {
    if (!f.title.trim() || !f.venue.trim()) {
      toast.error(language === "en" ? "Meeting title and venue are required." : "बैठकीचे शीर्षक व स्थळ आवश्यक आहे.");
      return;
    }

    try {
      const payload = {
        ...f,
        districtId: f.districtId || null,
        meetingLink: f.meetingLink || null,
        durationMin: Number(f.durationMin),
        scheduledAt: new Date(f.scheduledAt).toISOString(),
        participantIds: selected.length ? selected : [f.chairOfficerId],
      };

      const res = await apiClient.post('/meetings', payload);
      if (!res.data.success) throw new Error(res.data.message || "Failed to schedule meeting");

      const meeting = res.data.data;
      toast.success(language === "en" ? `Meeting scheduled — ${meeting.reference || meeting.title}` : `बैठक नियोजित — ${meeting.reference || meeting.title}`);
      router.push(`/meetings/${meeting.id}`);
    } catch (e: any) {
      toast.error(language === "en" ? "Error scheduling meeting." : "बैठक नियोजित करताना त्रुटी आली.");
    }
  }

  return (
    <>
      <PageHeader
        title={language === "en" ? "Schedule New Meeting" : "नवीन बैठक नियोजन"}
        subtitle={language === "en" ? "Define meeting details, venue and participating officers" : "बैठकीचा तपशील, स्थळ व सहभागी अधिकारी निश्चित करा"}
        breadcrumbs={[
          { label: language === "en" ? "Home" : "मुख्यपृष्ठ", href: "/dashboard" },
          { label: language === "en" ? "Meetings" : "बैठक नोंदवही", href: "/meetings" },
          { label: language === "en" ? "New Meeting" : "नवीन बैठक" },
        ]}
        actions={
          <Button size="sm" className="gap-1" onClick={submit}>
            <CalendarPlus className="size-3.5" /> {language === "en" ? "Schedule Meeting" : "बैठक नियोजित करा"}
          </Button>
        }
      />
      <div className="grid gap-4 p-4 sm:p-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <SectionCard title={language === "en" ? "Meeting Details" : "बैठक तपशील"}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={language === "en" ? "Title" : "शीर्षक"} full>
                <Input value={f.title} onChange={(e) => set("title", e.target.value)} className="h-9 text-sm" />
              </Field>
              <Field label={language === "en" ? "Purpose" : "उद्देश"} full>
                <Textarea value={f.purpose} onChange={(e) => set("purpose", e.target.value)} rows={4} className="text-sm" />
              </Field>
              <Field label={language === "en" ? "Mode" : "स्वरूप"}>
                <Select value={f.mode} onValueChange={(v) => set("mode", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {modes.map((x) => (
                      <SelectItem key={x.value} value={x.value}>
                        {language === "en" ? x.labelEn : x.labelMr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={language === "en" ? "Venue" : "स्थळ"}>
                <Input value={f.venue} onChange={(e) => set("venue", e.target.value)} className="h-9 text-sm" />
              </Field>
              <Field label={language === "en" ? "Online Link" : "ऑनलाइन दुवा"}>
                <Input value={f.meetingLink} onChange={(e) => set("meetingLink", e.target.value)} className="h-9 text-sm" placeholder="https://" />
              </Field>
              <Field label={language === "en" ? "Duration (Minutes)" : "कालावधी (मिनिटे)"}>
                <Input type="number" min={15} step={15} value={f.durationMin} onChange={(e) => set("durationMin", e.target.value)} className="h-9 text-sm" />
              </Field>
              <Field label={language === "en" ? "Date & Time" : "दिनांक व वेळ"}>
                <Input type="datetime-local" value={f.scheduledAt} onChange={(e) => set("scheduledAt", e.target.value)} className="h-9 text-sm" />
              </Field>
              <Field label={language === "en" ? "Department" : "विभाग"}>
                <Select value={f.departmentId} onValueChange={(v) => set("departmentId", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {m.departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {language === "en" && d.nameEn ? d.nameEn : d.nameMr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={language === "en" ? "District" : "जिल्हा"}>
                <Select value={f.districtId} onValueChange={(v) => set("districtId", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder={language === "en" ? "State-level" : "राज्यस्तरीय"} />
                  </SelectTrigger>
                  <SelectContent>
                    {m.districts.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.nameMr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={language === "en" ? "Chairperson" : "अध्यक्ष"}>
                <Select value={f.chairOfficerId} onValueChange={(v) => set("chairOfficerId", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {offs.slice(0, 40).map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        {o.nameMr} — {o.designationMr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </SectionCard>
          <AttachmentUploader description={language === "en" ? "Meeting agenda and reference documents — Image or PDF" : "बैठकीचे कार्यक्रमपत्रक व संदर्भ कागदपत्रे — प्रतिमा किंवा PDF"} />
        </div>

        <SectionCard title={language === "en" ? "Participating Officers" : "सहभागी अधिकारी"} description={language === "en" ? `${selected.length} Selected` : `${selected.length} निवडलेले`} contentClassName="max-h-[32rem] overflow-y-auto">
          <div className="space-y-1.5">
            {offs.slice(0, 60).map((o) => (
              <label key={o.id} className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 hover:bg-accent">
                <Checkbox
                  checked={selected.includes(o.id)}
                  onCheckedChange={(v) =>
                    setSelected((p) => (v ? [...p, o.id] : p.filter((x) => x !== o.id)))
                  }
                  className="mt-0.5"
                />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium">{o.nameMr}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{o.designationMr}</span>
                </span>
              </label>
            ))}
          </div>
        </SectionCard>
      </div>
    </>
  );
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? "sm:col-span-2" : undefined}>
      <Label className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
