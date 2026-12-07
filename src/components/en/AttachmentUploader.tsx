import { useRef, useState } from "react";
import { FileText, ImageIcon, Loader2, Paperclip, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SectionCard } from "@/components/en/primitives";
import { useTranslation } from "@/i18n/i18n";
import { apiClient } from "@/lib/axios";

export interface AttachmentItem {
  id: string;
  name: string;
  type: string;
  size: number;
  url: string;
}

function kb(size: number) {
  return size > 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(size / 1024))} KB`;
}

/** Marathi-first document attachment box with image/PDF preview. */
export function AttachmentUploader({
  title = "दस्तऐवज जोडा",
  description = "प्रतिमा (JPG/PNG) किंवा PDF — पूर्वावलोकनासह",
  module = "correspondence",
  value,
  onChange,
}: {
  title?: string;
  description?: string;
  module?: string;
  value?: AttachmentItem[];
  onChange?: (items: AttachmentItem[]) => void;
}) {
  const { translateUi } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [internal, setInternal] = useState<AttachmentItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const items = value ?? internal;
  const [preview, setPreview] = useState<AttachmentItem | null>(null);

  const update = (next: AttachmentItem[]) => {
    if (onChange) onChange(next);
    else setInternal(next);
  };

  return (
    <SectionCard
      title={translateUi(title)}
      description={translateUi(description)}
      actions={
        <Button
          size="sm"
          variant="outline"
          className="h-8 gap-1 text-xs"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <>
              <Loader2 className="size-3.5 animate-spin" /> {translateUi("अपलोड होत आहे…")}
            </>
          ) : (
            <>
              <Paperclip className="size-3.5" /> {translateUi("फाइल निवडा")}
            </>
          )}
        </Button>
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length === 0) return;
          setUploading(true);
          let newItems: AttachmentItem[] = [];

          try {
            const formData = new FormData();
            files.forEach((f) => formData.append("files", f));
            const res = await apiClient.post(`/upload/${module}`, formData, {
              headers: { "Content-Type": "multipart/form-data" },
            });
            if (res.data?.success && Array.isArray(res.data.data)) {
              newItems = res.data.data.map((item: any) => ({
                id: item.id || `att-${Date.now()}-${item.filename}`,
                name: item.originalname || item.name,
                type: item.mimetype || item.type,
                size: item.size,
                url: item.url,
              }));
            }
          } catch (err) {
            console.warn("Backend upload failed, falling back to local URL:", err);
          }

          if (newItems.length === 0) {
            newItems = files.map((f) => ({
              id: `${Date.now()}-${f.name}`,
              name: f.name,
              type: f.type,
              size: f.size,
              url: URL.createObjectURL(f),
            }));
          }

          setUploading(false);
          update([...items, ...newItems]);
          e.target.value = "";
        }}
      />

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
        >
          <Paperclip className="size-5 text-muted-foreground" />
          <span className="text-xs font-medium">{translateUi("दस्तऐवज येथे जोडा")}</span>
          <span className="text-[11px] text-muted-foreground">{translateUi("JPG, PNG, PDF — कमाल 10 MB प्रति फाइल")}</span>
        </button>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((a) => {
            const isImg = a.type.startsWith("image/");
            return (
              <li key={a.id} className="flex items-center gap-2.5 rounded-lg border border-border bg-card p-2">
                <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted">
                  {isImg ? (
                    <img src={a.url} alt={a.name} className="size-10 object-cover" />
                  ) : (
                    <FileText className="size-4 text-muted-foreground" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium">{a.name}</span>
                  <span className="block text-[11px] text-muted-foreground">{kb(a.size)}</span>
                </span>
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setPreview(a)}>
                  {translateUi("पूर्वावलोकन")}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-7 text-destructive"
                  aria-label={translateUi("काढा")}
                  onClick={() => update(items.filter((x) => x.id !== a.id))}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={Boolean(preview)} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              {preview?.type.startsWith("image/") ? <ImageIcon className="size-4" /> : <FileText className="size-4" />}
              {preview?.name}
            </DialogTitle>
          </DialogHeader>
          {preview &&
            (preview.type.startsWith("image/") ? (
              <img src={preview.url} alt={preview.name} className="max-h-[70vh] w-full rounded-lg object-contain" />
            ) : (
              <iframe src={preview.url} title={preview.name} className="h-[70vh] w-full rounded-lg border border-border" />
            ))}
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}
