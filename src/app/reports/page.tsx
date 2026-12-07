"use client";
import { PageHeader } from "@/components/en/primitives";
import { useTranslation } from "@/i18n/i18n";

export default function ReportsPage() {
  const { t, translateUi } = useTranslation();
  return (
    <>
      <PageHeader 
        title={translateUi("अहवाल केंद्र")} 
        breadcrumbs={[{ label: translateUi("योजना व अहवाल") }, { label: translateUi("अहवाल केंद्र") }]} 
      />
      <div className="p-6">
        <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6">
          <h3 className="font-semibold leading-none tracking-tight">{translateUi("अहवाल केंद्र")}</h3>
          <p className="text-sm text-muted-foreground mt-2">Report centre interface coming soon.</p>
        </div>
      </div>
    </>
  );
}
