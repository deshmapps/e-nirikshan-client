"use client";

import React from "react";
import { CheckCircle2, Clock, ArrowRight, Building2, User, Send, ShieldCheck, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/i18n/i18n";
import { fmtDateTime } from "@/lib/en/format";
import type { LetterJourneyStep } from "@/lib/en/types";

interface LetterJourneyStepperProps {
  journey: LetterJourneyStep[];
  isCompleted?: boolean;
  statusColor?: "Yellow" | "Green" | string;
  className?: string;
  compact?: boolean;
}

export function LetterJourneyStepper({
  journey,
  isCompleted = false,
  statusColor = "Yellow",
  className = "",
  compact = false,
}: LetterJourneyStepperProps) {
  const { language, t } = useTranslation();

  if (!journey || journey.length === 0) {
    return (
      <div className="flex items-center justify-center p-6 text-xs text-muted-foreground border border-dashed rounded-lg bg-muted/20">
        <Clock className="size-4 mr-2 opacity-60" />
        {t("letters.noMovement") || "कोणतीही प्रवास नोंद उपलब्ध नाही (No journey data available)"}
      </div>
    );
  }

  const isEn = language === "en";

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Top Lifecycle Header / Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-gradient-to-r from-muted/60 via-muted/30 to-background p-3 text-xs">
        <div className="flex items-center gap-2">
          <div
            className={`flex size-6 items-center justify-center rounded-full text-white font-bold text-[11px] shadow-sm ${
              isCompleted || statusColor === "Green"
                ? "bg-emerald-600 shadow-emerald-500/20"
                : "bg-amber-500 shadow-amber-500/20"
            }`}
          >
            {isCompleted ? <CheckCircle2 className="size-3.5" /> : <Clock className="size-3.5" />}
          </div>
          <div>
            <span className="font-semibold text-foreground">
              {isEn ? "Lifecycle Journey" : "पत्र जीवनचक्र प्रवास"}
            </span>
            <span className="text-muted-foreground ml-2 text-[11px]">
              ({journey.length} {isEn ? "milestones" : "टप्पे"})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={
              isCompleted || statusColor === "Green"
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
            }
          >
            <span
              className={`mr-1.5 size-1.5 rounded-full ${
                isCompleted || statusColor === "Green" ? "bg-emerald-500" : "bg-amber-500 animate-pulse"
              }`}
            />
            {isCompleted
              ? isEn ? "Closed / Resolved" : "निकाली / बंद (Closed)"
              : isEn ? "Active / In Progress" : "सक्रिय / प्रक्रियेत (Active)"}
          </Badge>
        </div>
      </div>

      {/* Stepper Timeline */}
      <div className="relative pl-6 sm:pl-8 before:absolute before:left-3 sm:before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-gradient-to-b before:from-primary/60 before:via-border before:to-muted-foreground/30">
        {journey.map((step, idx) => {
          const isLast = idx === journey.length - 1;
          const isOrigin = step.type === "origin" || idx === 0;
          const isDisposal = step.type === "disposal" || (isLast && isCompleted);

          let stepIcon = <User className="size-3 text-white" />;
          let iconBg = "bg-primary";
          let badgeBorder = "border-primary/20";

          if (isOrigin) {
            stepIcon = <Send className="size-3 text-white" />;
            iconBg = "bg-sky-600";
            badgeBorder = "border-sky-500/20";
          } else if (isDisposal) {
            stepIcon = <ShieldCheck className="size-3 text-white" />;
            iconBg = "bg-emerald-600";
            badgeBorder = "border-emerald-500/20";
          } else if (isLast && !isCompleted) {
            stepIcon = <MapPin className="size-3 text-white" />;
            iconBg = "bg-amber-500";
            badgeBorder = "border-amber-500/30";
          }

          return (
            <div key={idx} className="relative mb-5 last:mb-0 group">
              {/* Timeline Node Badge */}
              <div
                className={`absolute -left-6 sm:-left-8 top-0.5 flex size-6 items-center justify-center rounded-full shadow-sm ring-4 ring-background transition-transform duration-200 group-hover:scale-110 ${iconBg}`}
              >
                {stepIcon}
              </div>

              {/* Step Content Card */}
              <div
                className={`rounded-lg border p-3 text-xs transition-colors duration-150 ${
                  isLast
                    ? isCompleted
                      ? "border-emerald-500/30 bg-emerald-500/[0.04]"
                      : "border-amber-500/30 bg-amber-500/[0.04]"
                    : "border-border/80 bg-card/60 hover:border-primary/30"
                }`}
              >
                {/* Header row: Step # + Type Label + Timestamp */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-border/50">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-muted-foreground">
                      #{step.step}
                    </span>
                    <span className="font-semibold text-foreground">
                      {step.label}
                    </span>
                    {isLast && !isCompleted && (
                      <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        {isEn ? "Current Location" : "सध्याचे स्थान"}
                      </span>
                    )}
                    {isDisposal && (
                      <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                        {isEn ? "Final Milestone" : "अंतिम टप्पा"}
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] text-muted-foreground tabular-nums flex items-center gap-1">
                    <Clock className="size-3 opacity-70" />
                    {fmtDateTime(step.date)}
                  </span>
                </div>

                {/* Details row: Officer & Department */}
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium flex items-center gap-1">
                      <User className="size-3 opacity-60" />
                      {isEn ? "Officer / Custodian" : "अधिकारी"}
                    </span>
                    <div className="font-medium text-foreground">
                      <span data-no-translate>{step.officer || "—"}</span>
                    </div>
                    {step.previousOfficer && step.previousOfficer !== step.officer && (
                      <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <span>{isEn ? "From:" : "कडून:"}</span>
                        <span data-no-translate className="line-through opacity-70">{step.previousOfficer}</span>
                        <ArrowRight className="size-2.5 text-primary shrink-0" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium flex items-center gap-1">
                      <Building2 className="size-3 opacity-60" />
                      {isEn ? "Department" : "विभाग"}
                    </span>
                    <div className="font-medium text-foreground">
                      <span data-no-translate>{step.department || "—"}</span>
                    </div>
                    {step.previousDepartment && step.previousDepartment !== step.department && (
                      <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <span>{isEn ? "From Dept:" : "मागील विभाग:"}</span>
                        <span data-no-translate className="line-through opacity-70">{step.previousDepartment}</span>
                        <ArrowRight className="size-2.5 text-primary shrink-0" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
