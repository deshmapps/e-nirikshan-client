"use client";

import { Languages } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import "@/i18n/i18n";

export function LanguageSelector({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.resolvedLanguage || i18n.language;
  const isMarathi = currentLang?.startsWith("mr");

  return (
    <div
      className={cn(
        "inline-flex h-8 items-center gap-0.5 rounded-lg border p-0.5",
        inverted ? "border-white/20 bg-white/10 text-white" : "border-border bg-muted/45 text-foreground",
        className,
      )}
      role="group"
      aria-label={t("common.language")}
      data-no-translate
    >
      <Languages className="mx-1 size-3.5 opacity-65" aria-hidden="true" />
      <button
        type="button"
        onClick={() => i18n.changeLanguage("mr")}
        aria-pressed={isMarathi}
        className={cn(
          "h-6 rounded-md px-2 text-[11px] font-semibold transition-colors",
          isMarathi ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-background/60",
        )}
      >
        मराठी
      </button>
      <button
        type="button"
        onClick={() => i18n.changeLanguage("en")}
        aria-pressed={!isMarathi}
        className={cn(
          "h-6 rounded-md px-2 text-[11px] font-semibold transition-colors",
          !isMarathi ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-background/60",
        )}
      >
        English
      </button>
    </div>
  );
}