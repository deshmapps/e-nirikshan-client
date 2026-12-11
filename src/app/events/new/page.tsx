"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, SectionCard } from "@/components/en/primitives";
import { AttachmentUploader, type AttachmentItem } from "@/components/en/AttachmentUploader";
import { EVENT_STATUSES } from "@/lib/en/constants";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";

export default function NewEvent() {
  const router = useRouter();
  const { language } = useTranslation();
  const en = language === "en";

  const [districts, setDistricts] = useState<{ id: string; nameMr: string; nameEn?: string }[]>([]);
  const [eventCategories, setEventCategories] = useState<{ id: string; name: string; nameEn?: string }[]>([]);
  const [files, setFiles] = useState<AttachmentItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: "",
    type: "",
    organiser: "",
    districtId: "",
    venue: "",
    date: "",
    time: "10:00",
    priority: "Normal",
    majorPresence: "",
    status: "छाननीत",
    notes: "",
  });

  const set = (k: keyof typeof form, v: string) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    apiClient.get('/masters').then((res) => {
      if (res.data?.success) {
        const d = res.data.data?.districts || [];
        const cats = (res.data.data?.categories || []).filter((c: any) => c.type === "event");
        setDistricts(d);
        setEventCategories(cats);
        setForm((prev) => ({
          ...prev,
          districtId: prev.districtId || d[0]?.id || "",
          type: prev.type || cats[0]?.name || "",
        }));
      }
    }).catch(console.error);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.date || !form.venue.trim()) {
      toast.error(en ? "Programme name, date and venue are required." : "कार्यक्रमाचे नाव, दिनांक व स्थळ आवश्यक आहे.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        organiser: form.organiser.trim() || "—",
        districtNameMr: districts.find((d) => d.id === form.districtId)?.nameMr || "",
        venue: form.venue.trim(),
        scheduledAt: new Date(`${form.date}T${form.time}:00`).toISOString(),
        priority: form.priority,
        majorPresence: form.majorPresence.trim(),
        status: form.status,
      };

      const res = await apiClient.post('/events', payload);
      if (res.data?.success) {
        toast.success(en
          ? `Programme registered — ${res.data.data?.reference || ""}`
          : `कार्यक्रम नोंदवला — ${res.data.data?.reference || ""}`
        );
        router.push(`/events/${res.data.data?.id}`);
      } else {
        toast.error(en ? "Failed to register programme." : "कार्यक्रम नोंदणी अयशस्वी.");
      }
    } catch {
      toast.error(en ? "An error occurred. Please try again." : "त्रुटी आली. पुन्हा प्रयत्न करा.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        title={en ? "New Programme" : "कार्यक्रम नोंदणी"}
        subtitle={en ? "Register a new government programme" : "नवीन शासकीय कार्यक्रमाचा तपशील नोंदवा"}
        breadcrumbs={[
          { label: en ? "Home" : "मुख्यपृष्ठ", href: "/dashboard" },
          { label: en ? "Events" : "कार्यक्रम व्यवस्थापन", href: "/events" },
          { label: en ? "New Programme" : "कार्यक्रम नोंदणी" },
        ]}
      />

      <form onSubmit={submit} className="space-y-3 p-4 sm:p-6">
        {/* ─── Event Details ─── */}
        <SectionCard title={en ? "Programme Details" : "कार्यक्रम तपशील"}>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs">{en ? "Programme Name *" : "कार्यक्रमाचे नाव *"}</Label>
              <Input
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder={en ? "e.g. Jaljeevan Mission Tap Scheme Inauguration" : "उदा. जलजीवन मिशन नळ योजना उद्घाटन"}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{en ? "Event Type" : "कार्यक्रम प्रकार"}</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {eventCategories.map((c) => (
                    <SelectItem key={c.id} value={c.name}>{en ? (c.nameEn || c.name) : c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{en ? "Organiser / Department" : "आयोजक विभाग / संस्था"}</Label>
              <Input
                value={form.organiser}
                onChange={(e) => set("organiser", e.target.value)}
                placeholder={en ? "e.g. Zilla Parishad Pune" : "उदा. जिल्हा परिषद पुणे"}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{en ? "District" : "जिल्हा"}</Label>
              <Select value={form.districtId} onValueChange={(v) => set("districtId", v)}>
                <SelectTrigger className="h-9 text-xs"><SelectValue placeholder={en ? "Select district" : "जिल्हा निवडा"} /></SelectTrigger>
                <SelectContent>
                  {districts.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{en ? (d.nameEn || d.nameMr) : d.nameMr}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{en ? "Venue *" : "स्थळ *"}</Label>
              <Input
                value={form.venue}
                onChange={(e) => set("venue", e.target.value)}
                placeholder={en ? "e.g. District Headquarters, Pune" : "उदा. जिल्हाधिकारी कार्यालय, पुणे"}
                className="h-9 text-xs"
              />
            </div>
          </div>
        </SectionCard>

        {/* ─── Schedule & Planning ─── */}
        <SectionCard title={en ? "Schedule & Planning" : "वेळ व नियोजन"}>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{en ? "Date *" : "दिनांक *"}</Label>
              <Input type="date" value={form.date} onChange={(e) => set("date", e.target.value)} className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{en ? "Time" : "वेळ"}</Label>
              <Input type="time" value={form.time} onChange={(e) => set("time", e.target.value)} className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{en ? "Priority" : "प्राधान्य"}</Label>
              <Select value={form.priority} onValueChange={(v) => set("priority", v)}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Normal">{en ? "Normal" : "सामान्य"}</SelectItem>
                  <SelectItem value="Urgent">{en ? "Urgent" : "तातडीचे"}</SelectItem>
                  <SelectItem value="Critical">{en ? "Critical" : "अत्यंत तातडीचे"}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{en ? "Status" : "स्थिती"}</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EVENT_STATUSES.map((s: string) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs">{en ? "Chief Guest / Major Presence" : "प्रमुख उपस्थिती"}</Label>
              <Input
                value={form.majorPresence}
                onChange={(e) => set("majorPresence", e.target.value)}
                placeholder={en ? "e.g. Hon. Minister, Rural Development" : "उदा. मा. मंत्री, ग्राम विकास"}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5 md:col-span-3">
              <Label className="text-xs">{en ? "Notes / Programme Outline" : "टिप्पणी / कार्यक्रम रूपरेषा"}</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
                placeholder={en ? "Additional notes or programme agenda..." : "अतिरिक्त टिप्पण्या किंवा कार्यक्रम अजेंडा..."}
                rows={3}
                className="text-xs"
              />
            </div>
          </div>
        </SectionCard>

        {/* ─── Attachments ─── */}
        <AttachmentUploader
          title={en ? "Attach Documents" : "दस्तऐवज जोडा"}
          description={en ? "Invitation letter, attachments — image or PDF (with preview)" : "पत्राची प्रत, जोडपत्रे — प्रतिमा किंवा PDF (पूर्वावलोकनासह)"}
          value={files}
          onChange={setFiles}
        />

        {/* ─── Actions ─── */}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={() => router.push("/events")}
          >
            <ArrowLeft className="size-3.5" />
            {en ? "Cancel" : "रद्द करा"}
          </Button>
          <Button type="submit" size="sm" className="gap-1" disabled={submitting}>
            <CalendarPlus className="size-3.5" />
            {submitting
              ? (en ? "Registering..." : "नोंदवत आहे...")
              : (en ? "Register Programme" : "कार्यक्रम नोंदवा")
            }
          </Button>
        </div>
      </form>
    </>
  );
}
