"use client";
import React from "react";
import Link from "next/link";
import { Database, KeyRound, ShieldCheck, Upload, UserCog, Users } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/en/primitives";

export default function AdminIndexPage() {
  // Mock data to match the UI of the old app
  const repo = {
    letterMaster: [],
    movementHistory: [],
    uploadHistory: [],
    rowErrors: []
  };

  const lastUpload = null;

  return (
    <>
      <PageHeader
        title="प्रशासन"
        subtitle="मास्टर डेटा भांडार, डेटा अपलोड व प्रवेश नियंत्रण"
        breadcrumbs={[{ label: "मुख्यपृष्ठ", href: "/dashboard" }, { label: "प्रशासन" }]}
      />
      <div className="grid gap-3 p-4 sm:p-6 lg:grid-cols-2">
        <SectionCard title="डेटा अपलोड" description="eOffice Excel मधून पत्रव्यवहाराचा डेटा अपलोड व पडताळणी">
          <Link
            href="/admin/upload"
            className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
          >
            <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
              <Upload className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">डेटा अपलोड पृष्ठ उघडा</span>
              <span className="block text-xs text-muted-foreground">
                {lastUpload
                  ? `शेवटचा अपलोड: ${new Date(lastUpload).toLocaleString("mr-IN")}`
                  : "अद्याप कोणताही अपलोड झालेला नाही"}
              </span>
            </span>
          </Link>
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

        <SectionCard title="मास्टर डेटा भांडार" description="Letter Master व Movement History चा सद्यस्थिती सारांश">
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Stat icon={<Database className="size-4" />} label="Letter Master नोंदी" value={repo.letterMaster.length} />
            <Stat icon={<Users className="size-4" />} label="Movement नोंदी" value={repo.movementHistory.length} />
            <Stat icon={<Upload className="size-4" />} label="अपलोड बॅचेस" value={repo.uploadHistory.length} />
            <Stat icon={<ShieldCheck className="size-4" />} label="नोंदवलेल्या त्रुटी" value={repo.rowErrors.length} />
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
