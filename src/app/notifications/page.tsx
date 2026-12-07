"use client";
import { PageHeader } from "@/components/en/primitives";
import { useTranslation } from "@/i18n/i18n";

export default function NotificationsPage() {
  const { t, translateUi } = useTranslation();
  return (
    <>
      <PageHeader 
        title={translateUi("सूचना केंद्र")} 
        breadcrumbs={[{ label: t("navigation.system") }, { label: translateUi("सूचना केंद्र") }]} 
      />
      <div className="p-6">
        <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6">
          <h3 className="font-semibold leading-none tracking-tight">{translateUi("सूचना केंद्र")}</h3>
          <p className="text-sm text-muted-foreground mt-2">Notification centre interface coming soon.</p>
        </div>
      </div>
    </>
  );
}
