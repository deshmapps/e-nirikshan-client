"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SectionCard } from "@/components/en/primitives";
import { apiClient } from "@/lib/axios";
import { fmtDateTime } from "@/lib/en/format";
import { useTranslation } from "@/i18n/i18n";

export default function NotificationsPage() {
  const { language, t, translateUi } = useTranslation();
  const isEn = language === "en";
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/notifications", { params: { unreadOnly, limit: 100 } });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setItems(res.data.data);
      }
    } catch {
      toast.error(isEn ? "Failed to load notifications" : "सूचना लोड करण्यात त्रुटी");
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, isEn]);

  useEffect(() => {
    void load();
  }, [load]);

  const markRead = async (id: string) => {
    try {
      await apiClient.put(`/notifications/${id}/read`);
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, read: true } : it)));
    } catch {
      toast.error("Failed to mark notification read");
    }
  };

  const markAllRead = async () => {
    try {
      await apiClient.put("/notifications/read-all");
      setItems((prev) => prev.map((it) => ({ ...it, read: true })));
      toast.success(isEn ? "All notifications marked read" : "सर्व सूचना वाचलेल्या म्हणून नोंदवल्या");
    } catch {
      toast.error("Failed to mark all read");
    }
  };

  const unreadCount = items.filter((n) => !n.read).length;

  return (
    <>
      <PageHeader
        title={translateUi("सूचना केंद्र")}
        subtitle={
          isEn
            ? `${unreadCount} unread notifications across letters, transfers, and escalations`
            : `${unreadCount} न वाचलेल्या सूचना — पत्र वितरण, हस्तांतरण व मुदत स्मरणपत्रे`
        }
        breadcrumbs={[{ label: t("navigation.system") }, { label: translateUi("सूचना केंद्र") }]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={unreadOnly ? "default" : "outline"}
              className="h-8 text-xs"
              onClick={() => setUnreadOnly((v) => !v)}
            >
              {isEn ? "Unread Only" : "फक्त न वाचलेल्या"}
            </Button>
            <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={markAllRead} disabled={!unreadCount}>
              <CheckCheck className="size-3.5" />
              {isEn ? "Mark all read" : "सर्व वाचलेले करा"}
            </Button>
          </div>
        }
      />

      <div className="p-4 sm:p-6">
        <SectionCard
          title={isEn ? "Inbox & System Alerts" : "सूचना यादी"}
          description={isEn ? "Officer assignments, SLA warnings, and upload summaries" : "अधिकारी वितरण, प्रलंबित स्मरण व अपलोड सारांश"}
          contentClassName="p-0"
        >
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> {isEn ? "Loading..." : "लोड होत आहे..."}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
              <Bell className="size-6 opacity-40" />
              <span>{isEn ? "No notifications found." : "कोणतीही सूचना उपलब्ध नाही."}</span>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((n) => (
                <li
                  key={n.id}
                  className={`flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-xs transition-colors ${
                    !n.read ? "bg-primary/[0.04]" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.read && <span className="size-2 rounded-full bg-primary" />}
                      <span className="font-semibold text-foreground">{n.title}</span>
                      <Badge variant={n.type === "WARNING" ? "destructive" : "outline"} className="text-[10px]">
                        {n.type || "INFO"}
                      </Badge>
                      {n.computer_number && (
                        <Badge variant="secondary" className="font-mono text-[10px]">
                          {n.computer_number}
                        </Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground leading-relaxed">{n.message}</p>
                    <p className="text-[11px] text-muted-foreground">{fmtDateTime(n.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {n.link && (
                      <Button size="sm" variant="outline" className="h-7 gap-1 text-[11px]" asChild>
                        <Link href={n.link}>
                          <ExternalLink className="size-3" /> {isEn ? "Open" : "पहा"}
                        </Link>
                      </Button>
                    )}
                    {!n.read && (
                      <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => markRead(n.id)}>
                        {isEn ? "Mark read" : "वाचले"}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  );
}
