"use client";
import { PageHeader } from "@/components/en/primitives";
import { useTranslation } from "@/i18n/i18n";

export default function SchemesPage() {
  const { t, translateUi } = useTranslation();
  return (
    <>
      <PageHeader 
        title={translateUi("योजना अंमलबजावणी")} 
        breadcrumbs={[{ label: translateUi("योजना व अहवाल") }, { label: translateUi("योजना अंमलबजावणी") }]} 
      />
      <div className="p-6">
        <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6">
          <h3 className="font-semibold leading-none tracking-tight">{translateUi("योजना अंमलबजावणी")}</h3>
          <p className="text-sm text-muted-foreground mt-2">Scheme implementation interface coming soon.</p>
        </div>
      </div>
    </>
  );
}
