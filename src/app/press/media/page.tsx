"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Film, Image as ImageIcon, Share2, Check, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState, KpiCard, LoadingRows, PageHeader, SectionCard, StatusBadge } from "@/components/en/primitives";
import { fmtDateTime } from "@/lib/en/format";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";
import { type PressReleaseItem } from "../page";

export interface PressMediaItem {
  id: string;
  releaseId?: string;
  name: string;
  caption?: string;
  kind: "छायाचित्र" | "व्हिडिओ" | "दस्तऐवज" | string;
  url?: string;
  approved: boolean;
  sharedChannels: { channel: string; at: string }[];
  createdAt: string;
  updatedAt?: string;
  release?: PressReleaseItem | null;
}

const CHANNELS_MR = ["महासंवाद", "X (ट्विटर)", "फेसबुक", "व्हॉट्सअ‍ॅप वृत्तसमूह", "ई-मेल वृत्तपत्रे"];
const CHANNELS_EN = ["Mahasamvad", "X (Twitter)", "Facebook", "WhatsApp Media", "Email Press List"];

export default function PressMediaRoom() {
  const { language } = useTranslation();
  const en = language === "en";

  const [q, setQ] = useState("");
  const [mediaItems, setMediaItems] = useState<PressMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sharingId, setSharingId] = useState<string | null>(null);

  // Fetch Media Items directly from Backend API
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/press/media");
      if (res.data?.success && Array.isArray(res.data?.rows)) {
        setMediaItems(res.data.rows);
      }
    } catch (err) {
      console.error("Failed to load press media from API:", err);
      toast.error(en ? "Failed to load media items" : "माध्यम बाबी लोड करण्यास अयशस्वी");
    } finally {
      setLoading(false);
    }
  }, [en]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time Channel Share API Call
  const handleShare = async (itemId: string, channel: string) => {
    setSharingId(`${itemId}-${channel}`);
    try {
      const res = await apiClient.post(`/press/media/${itemId}/share`, { channel });
      if (res.data?.success && res.data?.data) {
        const updatedItem: PressMediaItem = res.data.data;
        setMediaItems((prev) =>
          prev.map((item) =>
            item.id === itemId
              ? { ...item, sharedChannels: updatedItem.sharedChannels }
              : item
          )
        );
        toast.success(
          en ? `Distributed to ${channel}` : `${channel} वर यशस्वीरित्या प्रसारित केले`
        );
      }
    } catch (err) {
      console.error("Failed to share media:", err);
      toast.error(en ? "Failed to share media item" : "माध्यम प्रसारित करण्यात अडचण आली");
    } finally {
      setSharingId(null);
    }
  };

  // Filter items by search query
  const filtered = useMemo(() => {
    if (!q.trim()) return mediaItems;
    const lower = q.toLowerCase();
    return mediaItems.filter(
      (m) =>
        m.name.toLowerCase().includes(lower) ||
        (m.caption && m.caption.toLowerCase().includes(lower)) ||
        (m.release?.title && m.release.title.toLowerCase().includes(lower)) ||
        (m.release?.reference && m.release.reference.toLowerCase().includes(lower))
    );
  }, [mediaItems, q]);

  // Dynamic KPI counts
  const photos = mediaItems.filter((m) => m.kind === "छायाचित्र").length;
  const videos = mediaItems.filter((m) => m.kind === "व्हिडिओ").length;
  const docs = mediaItems.filter((m) => m.kind === "दस्तऐवज").length;
  const shared = mediaItems.filter((m) => m.sharedChannels && m.sharedChannels.length > 0).length;

  const getIcon = (kind: string) => {
    if (kind === "व्हिडिओ") return <Film className="size-4 text-sky-500" />;
    if (kind === "दस्तऐवज") return <FileText className="size-4 text-emerald-500" />;
    return <ImageIcon className="size-4 text-indigo-500" />;
  };

  return (
    <>
      <PageHeader
        title={en ? "Media Room" : "प्रसार माध्यम कक्ष"}
        subtitle={
          en
            ? `${mediaItems.length} media items · ${shared} distributed`
            : `${mediaItems.length} माध्यम बाबी · ${shared} वितरित`
        }
        breadcrumbs={[
          { label: en ? "Home" : "मुख्यपृष्ठ", href: "/dashboard" },
          { label: en ? "Press Releases" : "प्रसिद्धीपत्रके", href: "/press" },
          { label: en ? "Media Room" : "प्रसार माध्यम कक्ष" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={loadData}
              disabled={loading}
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>{en ? "Refresh" : "ताजे करा"}</span>
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" asChild>
              <Link href="/press">
                <ArrowLeft className="size-3.5" />
                <span>{en ? "Back to Press List" : "प्रसिद्धीपत्रक यादीकडे परत"}</span>
              </Link>
            </Button>
          </div>
        }
      />

      <div className="space-y-4 p-4 sm:p-6">
        {/* KPI Summary Cards */}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label={en ? "Photographs" : "छायाचित्रे"}
            value={photos}
            tone="primary"
          />
          <KpiCard
            label={en ? "Videos" : "व्हिडिओ"}
            value={videos}
          />
          <KpiCard
            label={en ? "Documents" : "दस्तऐवज"}
            value={docs}
          />
          <KpiCard
            label={en ? "Distributed Items" : "वितरित बाबी"}
            value={shared}
            tone="success"
          />
        </div>

        {/* Search Bar */}
        <div className="rounded-lg border border-border bg-card p-2.5 shadow-sm">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={
              en
                ? "Search media title, press release or topic..."
                : "माध्यम अथवा प्रसिद्धीपत्रक शोधा…"
            }
            className="h-9 text-sm"
          />
        </div>

        {/* Media Grid */}
        {loading ? (
          <LoadingRows rows={4} cols={3} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={en ? "No Media Found" : "माध्यम आढळले नाही"}
            description={en ? "Try changing your search terms." : "शोध निकष बदलून पुन्हा प्रयत्न करा."}
          />
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((m) => (
              <SectionCard key={m.id} title={m.name} description={m.caption}>
                <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                    {getIcon(m.kind)}
                    <span>
                      {en
                        ? m.kind === "छायाचित्र" ? "Photo" : m.kind === "व्हिडिओ" ? "Video" : "Document"
                        : m.kind}
                    </span>
                  </span>
                  <StatusBadge status={m.approved ? "मंजूर" : "प्रलंबित"} />
                </div>

                {m.release && (
                  <Link
                    href={`/press/${m.release.id || ""}`}
                    className="mt-2.5 block truncate text-xs font-medium text-primary hover:underline"
                  >
                    {m.release.reference} — {m.release.title}
                  </Link>
                )}

                <p className="mt-1 text-[11px] text-muted-foreground">
                  {en ? "Added:" : "जोडले:"} {fmtDateTime(m.createdAt)}
                </p>

                {/* Channel Share Action Buttons */}
                <div className="mt-3">
                  <div className="text-[11px] font-medium text-muted-foreground mb-1.5">
                    {en ? "Distribute to Channels:" : "माध्यम वाहिन्यांवर पाठवा:"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(en ? CHANNELS_EN : CHANNELS_MR).map((ch, idx) => {
                      const canonicalName = CHANNELS_MR[idx];
                      const isShared = m.sharedChannels && m.sharedChannels.some(
                        (s) => s.channel === canonicalName || s.channel === ch
                      );
                      const isCurrentlySharing = sharingId === `${m.id}-${canonicalName}`;

                      return (
                        <Button
                          key={ch}
                          size="sm"
                          variant={isShared ? "secondary" : "outline"}
                          disabled={isCurrentlySharing}
                          className={`h-6 gap-1 px-2 text-[11px] ${
                            isShared
                              ? "border-emerald-500/40 text-emerald-600 dark:text-emerald-400 font-medium bg-emerald-50/50 dark:bg-emerald-950/20"
                              : ""
                          }`}
                          onClick={() => handleShare(m.id, canonicalName)}
                        >
                          {isShared ? (
                            <Check className="size-3 text-emerald-500" />
                          ) : (
                            <Share2 className="size-3" />
                          )}
                          <span>{ch}</span>
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {/* Distributed Badges */}
                {m.sharedChannels && m.sharedChannels.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1 pt-2 border-t border-border/40">
                    {m.sharedChannels.map((s, i) => (
                      <Badge
                        key={`${s.channel}-${i}`}
                        variant="secondary"
                        className="rounded-md text-[10px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                      >
                        ✓ {s.channel}
                      </Badge>
                    ))}
                  </div>
                )}
              </SectionCard>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
