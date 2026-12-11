"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslation } from "@/i18n/i18n";

import { Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AiBanner, ConfidenceChip, PageHeader, SectionCard } from "@/components/en/primitives";
import { AttachmentUploader } from "@/components/en/AttachmentUploader";
import { suggestClassificationFromDb } from "@/lib/en/ai";
import { PRIORITIES } from "@/lib/en/constants";
import { apiClient } from "@/lib/axios";



const CHANNELS = ["लेखी अर्ज", "दूरध्वनी", "ई-मेल", "आपले सरकार पोर्टल", "जनता दरबार", "समाजमाध्यम"];

export default function NewComplaint() {
  const router = useRouter();
  const { translateUi } = useTranslation();
  const [m, setM] = useState<{ categories: any[]; departments: any[]; districts: any[]; constituencies: any[] }>({
    categories: [],
    departments: [],
    districts: [],
    constituencies: [],
  });
  const [ai, setAi] = useState<Awaited<ReturnType<typeof suggestClassificationFromDb>> | null>(null);
  const [f, setF] = useState({
    applicantName: "",
    applicantMobile: "",
    applicantAddress: "",
    subject: "",
    detail: "",
    categoryId: "",
    priority: "सामान्य",
    departmentId: "",
    districtId: "",
    constituencyId: "",
    channel: CHANNELS[0]!,
    slaDays: "15",
  });
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    apiClient.get("/masters").then((res) => {
      if (res.data?.success && res.data.data) {
        const md = res.data.data;
        setM({
          categories: md.categories || [],
          departments: md.departments || [],
          districts: md.districts || [],
          constituencies: md.constituencies || [],
        });
        setF((prev) => ({
          ...prev,
          categoryId: prev.categoryId || md.categories?.find((c: any) => c.type === "complaint")?.id || "",
          departmentId: prev.departmentId || md.departments?.[0]?.id || "",
          districtId: prev.districtId || md.districts?.[0]?.id || "",
          constituencyId: prev.constituencyId || md.constituencies?.[0]?.id || "",
        }));
      }
    }).catch(() => {});
  }, []);

  const constituencies = m.constituencies;

  function submit() {
    if (!f.applicantName.trim() || !f.subject.trim() || !/^\d{10}$/.test(f.applicantMobile)) {
      toast.error(translateUi("अर्जदाराचे नाव, विषय व १० अंकी भ्रमणध्वनी क्रमांक आवश्यक आहे."));
      return;
    }

    const payload = {
        reference_number: `CMP-${Date.now().toString().slice(-6)}`,
        applicant_name: f.applicantName,
        contact_number: f.applicantMobile,
        subject: f.subject,
        description: f.detail || "—",
        constituency_id: f.constituencyId || constituencies[0]?.id || null,
        status: 'NEW',
    };

    apiClient.post("/complaints", payload).then((res) => {
      if (res.data?.success) {
        const c = res.data.data;
        toast.success(
          `${translateUi("तक्रार नोंदविली")} — ${c.reference_number}`
        );
        router.push(`/complaints/${c.id}`);
      }
    }).catch(() => toast.error(translateUi("तक्रार नोंदविताना त्रुटी आली.")));
  }

  return (
    <>
      <PageHeader
        title={translateUi("नवीन अर्ज नोंदणी")}
        subtitle={translateUi("नागरिकाकडून प्राप्त तक्रारीची प्रणालीत नोंद")}
        breadcrumbs={[
          { label: translateUi("मुख्यपृष्ठ"), href: "/dashboard" },
          { label: translateUi("अर्ज नोंदवही"), href: "/complaints" },
          { label: translateUi("नवीन अर्ज") },
        ]}
        actions={
          <Button size="sm" className="gap-1" onClick={submit}>
            <Send className="size-3.5" /> {translateUi("नोंदणी करा")}
          </Button>
        }
      />
      <div className="grid gap-4 p-4 sm:p-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <SectionCard title={translateUi("अर्जदार माहिती")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <F label="अर्जदाराचे नाव">
                <Input value={f.applicantName} onChange={(e) => set("applicantName", e.target.value)} className="h-9 text-sm" />
              </F>
              <F label="भ्रमणध्वनी क्रमांक">
                <Input
                  value={f.applicantMobile}
                  onChange={(e) => set("applicantMobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="१० अंकी"
                  className="h-9 text-sm"
                />
              </F>
              <F label="पत्ता" full>
                <Textarea value={f.applicantAddress} onChange={(e) => set("applicantAddress", e.target.value)} rows={2} className="text-sm" />
              </F>
              <F label="प्राप्ती माध्यम">
                <Select value={f.channel} onValueChange={(v) => set("channel", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CHANNELS.map((c) => (
                      <SelectItem key={c} value={c}>
                        <span data-no-translate>{c}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </F>
              <F label="मुदत (दिवस)">
                <Input type="number" min={1} value={f.slaDays} onChange={(e) => set("slaDays", e.target.value)} className="h-9 text-sm" />
              </F>
            </div>
          </SectionCard>

          <SectionCard title={translateUi("तक्रार तपशील")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <F label="विषय" full>
                <Input value={f.subject} onChange={(e) => set("subject", e.target.value)} className="h-9 text-sm" />
              </F>
              <F label="सविस्तर तपशील" full>
                <Textarea value={f.detail} onChange={(e) => set("detail", e.target.value)} rows={5} className="text-sm" />
              </F>
              <F label="वर्गवारी">
                <Select value={f.categoryId} onValueChange={(v) => set("categoryId", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {m.categories
                      .filter((c) => c.type === "complaint")
                      .map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          <span data-no-translate>{c.name}</span>
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </F>
              <F label="प्राधान्य">
                <Select value={f.priority} onValueChange={(v) => set("priority", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((p: string) => (
                      <SelectItem key={p} value={p}>
                        <span data-no-translate>{p}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </F>
              <F label="विभाग">
                <Select value={f.departmentId} onValueChange={(v) => set("departmentId", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {m.departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        <span data-no-translate>{d.nameMr}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </F>
              <F label="जिल्हा">
                <Select
                  value={f.districtId}
                  onValueChange={(v) => {
                    set("districtId", v);
                    set("constituencyId", "");
                  }}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {m.districts.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        <span data-no-translate>{d.nameMr}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </F>
              <F label="मतदारसंघ">
                <Select value={f.constituencyId} onValueChange={(v) => set("constituencyId", v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="निवडा" />
                  </SelectTrigger>
                  <SelectContent>
                    {constituencies.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <span data-no-translate>{c.nameMr}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </F>
            </div>
          </SectionCard>
          <AttachmentUploader description={translateUi("अर्जासोबतची कागदपत्रे — प्रतिमा किंवा PDF (पूर्वावलोकनासह)")} />
        </div>

        <SectionCard
          title={translateUi("AI सहाय्य")}
          description={translateUi("वर्गीकरण व निकड सूचना")}
          actions={
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1 text-xs"
              onClick={async () => {
                if (f.subject.trim().length < 8) {
                  toast.error(translateUi("विषय किमान ८ अक्षरांचा असावा."));
                  return;
                }
                const res = await suggestClassificationFromDb(`${f.subject} ${f.detail}`, f.subject, m);
                setAi(res);
              }}
            >
              <Sparkles className="size-3" /> {translateUi("विश्लेषण")}
            </Button>
          }
        >
          <AiBanner />
          {ai ? (
            <div className="mt-3 space-y-2 text-xs">
              <Row label="वर्गवारी" value={ai.category.label} conf={ai.category.confidence} />
              <Row label="विभाग" value={ai.department.label} conf={ai.department.confidence} />
              <Row label="प्राधान्य" value={ai.priority.label} conf={ai.priority.confidence} />
              <Button
                size="sm"
                className="w-full"
                onClick={() => {
                  setF((p) => ({
                    ...p,
                    departmentId: ai.department.value || p.departmentId,
                    priority: ai.priority.value,
                  }));
                  toast.success(translateUi("सूचना लागू केल्या."));
                }}
              >
                {translateUi("सूचना स्वीकारा")}
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">{translateUi("विषय भरल्यानंतर विश्लेषण करा.")}</p>
          )}
        </SectionCard>
      </div>
    </>
  );
}

function F({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  const { translateUi } = useTranslation();
  return (
    <div className={full ? "sm:col-span-2" : undefined}>
      <Label className="mb-1.5 block text-xs font-medium text-muted-foreground">{translateUi(label)}</Label>
      {children}
    </div>
  );
}

function Row({ label, value, conf }: { label: string; value: string; conf: number }) {
  const { translateUi } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-border px-2 py-1.5">
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{translateUi(label)}</p>
        <p className="truncate text-xs font-medium">{value}</p>
      </div>
      <ConfidenceChip value={conf} />
    </div>
  );
}








