"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Database, KeyRound, MailCheck, ShieldCheck, Tags, Upload, UserCheck, UserCog, Users } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/en/primitives";
import { apiClient } from "@/lib/axios";

export default function AdminIndexPage() {
  const [kpis, setKpis] = useState<{
    letters: number;
    movements: number;
    uploadBatches: number;
    categoryRules: number;
    unclassifiedLetters: number;
    officersCount: number;
    commLogsCount: number;
    lastUpload?: { uploaded_at?: string; file_name?: string } | null;
  }>({
    letters: 0,
    movements: 0,
    uploadBatches: 0,
    categoryRules: 0,
    unclassifiedLetters: 0,
    officersCount: 0,
    commLogsCount: 0,
    lastUpload: null,
  });

  useEffect(() => {
    apiClient
      .get("/admin/kpis")
      .then((res) => {
        if (res.data?.success && res.data.data) {
          setKpis(res.data.data);
        }
      })
      .catch(() => {});
  }, []);

  const lastUpload = kpis.lastUpload?.uploaded_at;

  return (
    <>
      <PageHeader
        title="प्रशासन"
        subtitle="मास्टर डेटा भांडार, डेटा अपलोड, अधिकारी निर्देशिका व संदेश नियंत्रण"
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "प्रशासन" }]}
      />
      <div className="grid gap-3 p-4 sm:p-6 lg:grid-cols-2">
        <SectionCard title="डेटा अपलोड व वर्गवारी मास्टर" description="eOffice Excel आयात, प्रोफाइल मॅपिंग व कीवर्ड नियम">
          <div className="grid gap-2">
            <Link
              href="/admin/upload"
              className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
            >
              <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <Upload className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">डेटा अपलोड व नियम स्टुडिओ</span>
                <span className="block text-xs text-muted-foreground">
                  {lastUpload
                    ? `शेवटचा अपलोड: ${new Date(lastUpload).toLocaleString("mr-IN")}`
                    : "अद्याप कोणताही अपलोड झालेला नाही"}
                </span>
              </span>
            </Link>
            <Link
              href="/admin/officers"
              className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
            >
              <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <UserCheck className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">अधिकारी निर्देशिका (Officer Directory)</span>
                <span className="block text-xs text-muted-foreground">eOffice अधिकारी मोबाईल, ईमेल व वापरकर्ता जोडणी</span>
              </span>
            </Link>
            <Link
              href="/admin/communications"
              className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
            >
              <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <MailCheck className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">संदेश व टेम्प्लेट्स केंद्र (SMS / Email / Tapal)</span>
                <span className="block text-xs text-muted-foreground">DLT टेम्प्लेट्स व सर्व पाठवलेल्या संदेशांची नोंद</span>
              </span>
            </Link>
          </div>
        </SectionCard>

        <SectionCard title="वापरकर्ता व परवानग्या" description="वापरकर्ता खाती, भूमिका व मॉड्यूल परवानग्यांचे नियंत्रण">
          <div className="grid gap-2">
            <Link
              href="/admin/users"
              className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
            >
              <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <UserCog className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">वापरकर्ता व्यवस्थापन</span>
                <span className="block text-xs text-muted-foreground">खाती, भूमिका व प्रवेश स्थिती</span>
              </span>
            </Link>
            <Link
              href="/admin/permissions"
              className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
            >
              <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <KeyRound className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">परवानगी व्यवस्थापन</span>
                <span className="block text-xs text-muted-foreground">भूमिकानिहाय मॉड्यूल परवानग्या</span>
              </span>
            </Link>
          </div>
        </SectionCard>

        <SectionCard title="मास्टर डेटा भांडार" description="Letter Master, Officers व Communication चा सद्यस्थिती सारांश" className="lg:col-span-2">
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4 lg:grid-cols-7">
            <Stat icon={<Database className="size-4" />} label="Letter Master" value={kpis.letters} />
            <Stat icon={<Users className="size-4" />} label="Movement नोंदी" value={kpis.movements} />
            <Stat icon={<Upload className="size-4" />} label="अपलोड बॅचेस" value={kpis.uploadBatches} />
            <Stat icon={<Tags className="size-4" />} label="वर्गवारी नियम" value={kpis.categoryRules} />
            <Stat icon={<ShieldCheck className="size-4" />} label="अवर्गीकृत पत्रे" value={kpis.unclassifiedLetters} />
            <Stat icon={<UserCheck className="size-4" />} label="अधिकारी (Directory)" value={kpis.officersCount} />
            <Stat icon={<MailCheck className="size-4" />} label="संदेश नोंदी (Logs)" value={kpis.commLogsCount} />
          </dl>
        </SectionCard>
      </div>
    </>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon} {label}
      </dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
