import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Inbox,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtNum, type SlaState } from "@/lib/en/format";
// import { AI_DISCLAIMER_MR } from "@/lib/en/ai";
import { useTranslation } from "@/i18n/i18n";

/* ------------------------------ page header ------------------------------ */

export function PageHeader({
  title,
  subtitle,
  breadcrumbs,
  actions,
}: {
  title: string;
  subtitle?: string;
  breadcrumbs?: { label: string; href?: string }[];
  actions?: ReactNode;
}) {
  return (
    <header className="page-header-gradient relative overflow-hidden border-b border-border px-4 py-4 sm:px-6 sm:py-5">
      <span className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-saffron via-primary to-success" />
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="mb-1.5 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
          {breadcrumbs.map((b, i) => (
            <span key={`${b.label}-${i}`} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3" />}
              {b.href ? (
                <Link href={b.href} className="transition-colors hover:text-primary">
                  {b.label}
                </Link>
              ) : (
                <span className="text-foreground">{b.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 sm:flex sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">{title}</h1>
          {subtitle && <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{subtitle}</p>}
        </div>
        {actions && <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/* -------------------------------- kpi card -------------------------------- */

export function KpiCard({
  label,
  value,
  hint,
  delta,
  tone = "default",
  icon,
  href,
}: {
  label: string;
  value: string | number;
  hint?: string;
  delta?: number;
  tone?: "default" | "success" | "warning" | "danger" | "primary";
  icon?: ReactNode;
  href?: string;
}) {
  const toneCls: Record<string, string> = {
    default: "border-border bg-gradient-to-br from-card to-muted/60",
    primary: "border-primary/25 bg-gradient-to-br from-primary/[0.09] to-card",
    success: "border-success/25 bg-gradient-to-br from-success/[0.10] to-card",
    warning: "border-warning/35 bg-gradient-to-br from-warning/[0.14] to-card",
    danger: "border-destructive/25 bg-gradient-to-br from-destructive/[0.10] to-card",
  };
  const iconCls: Record<string, string> = {
    default: "bg-muted text-muted-foreground",
    primary: "bg-primary/12 text-primary",
    success: "bg-success/12 text-success",
    warning: "bg-warning/20 text-warning-foreground",
    danger: "bg-destructive/12 text-destructive",
  };
  const body = (
    <Card className={cn("kpi-sheen lift h-full gap-0 rounded-xl py-0 shadow-none", toneCls[tone])}>
      <CardContent className="relative z-10 flex h-full flex-col gap-1 p-4">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-muted-foreground">{label}</span>
          {icon && <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", iconCls[tone])}>{icon}</span>}
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[26px] leading-tight font-semibold tabular-nums tracking-tight text-foreground">
            {typeof value === "number" ? fmtNum(value) : value}
          </span>
          {typeof delta === "number" && (
            <span
              className={cn(
                "flex items-center gap-0.5 text-xs font-medium",
                delta >= 0 ? "text-success" : "text-destructive",
              )}
            >
              {delta >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
              {fmtNum(Math.abs(delta), 1)}%
            </span>
          )}
        </div>
        {hint && <span className="mt-auto pt-1 text-xs text-muted-foreground">{hint}</span>}
      </CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}


/* ------------------------------ status badge ------------------------------ */

const STATUS_TONE: Record<string, string> = {
  // Spec §10: Correspondence statuses (Active = Yellow, Closed = Green)
  Active: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  Closed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  Yellow: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  Green: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  सक्रिय: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  PENDING: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  IN_PROGRESS: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  DISPATCHED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  RESOLVED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  मसुदा: "bg-muted text-muted-foreground border-border",
  नोंदणीकृत: "bg-primary/10 text-primary border-primary/20",
  नियुक्त: "bg-primary/10 text-primary border-primary/20",
  प्रक्रियेत: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  प्रलंबित: "bg-warning/15 text-warning-foreground border-warning/35",
  "माहिती प्रतीक्षेत": "bg-warning/15 text-warning-foreground border-warning/35",
  एस्कलेटेड: "bg-destructive/10 text-destructive border-destructive/25",
  निकाली: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  निवारण: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  बंद: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  पुनःउघडलेली: "bg-destructive/10 text-destructive border-destructive/25",
  नियोजित: "bg-primary/10 text-primary border-primary/20",
  पुष्टी: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  पूर्ण: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  स्थगित: "bg-warning/15 text-warning-foreground border-warning/35",
  रद्द: "bg-destructive/10 text-destructive border-destructive/25",
  सादर: "bg-info/10 text-info border-info/25",
  दुरुस्तीसाठी: "bg-warning/15 text-warning-foreground border-warning/35",
  मंजूर: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  मंजुरीसाठी: "bg-info/10 text-info border-info/25",
  प्रकाशित: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  संग्रहित: "bg-muted text-muted-foreground border-border",
  नाकारलेले: "bg-destructive/10 text-destructive border-destructive/25",
  "आमंत्रण प्राप्त": "bg-primary/10 text-primary border-primary/20",
  छाननीत: "bg-info/10 text-info border-info/25",
  नवीन: "bg-primary/10 text-primary border-primary/20",
  निष्क्रिय: "bg-muted text-muted-foreground border-border",
  "अत्यंत तातडीचे": "bg-destructive/10 text-destructive border-destructive/25",
  तातडीचे: "bg-warning/15 text-warning-foreground border-warning/35",
  सामान्य: "bg-muted text-muted-foreground border-border",
  उच्च: "bg-destructive/10 text-destructive border-destructive/25",
  मध्यम: "bg-warning/15 text-warning-foreground border-warning/35",
  कमी: "bg-muted text-muted-foreground border-border",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const { translateUi } = useTranslation();
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-md px-1.5 py-0 text-[11px] font-medium",
        STATUS_TONE[status] ?? "bg-muted text-muted-foreground border-border",
        className,
      )}
    >
      {translateUi(status)}
    </Badge>
  );
}

/* --------------------------------- SLA pill -------------------------------- */

export function SlaPill({ sla }: { sla: SlaState }) {
  const tone = {
    success: "text-success",
    warning: "text-warning-foreground",
    danger: "text-destructive",
    muted: "text-muted-foreground",
  }[sla.tone];
  const bar = {
    success: "[&>div]:bg-success",
    warning: "[&>div]:bg-warning",
    danger: "[&>div]:bg-destructive",
    muted: "[&>div]:bg-muted-foreground",
  }[sla.tone];
  return (
    <div className="min-w-28 space-y-1">
      <div className={cn("flex items-center gap-1 text-xs font-medium", tone)}>
        {sla.overdue && <AlertTriangle className="size-3" />}
        {sla.label}
      </div>
      <Progress value={sla.pct} className={cn("h-1", bar)} />
    </div>
  );
}

/* ------------------------------- empty state ------------------------------- */

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-14 text-center">
      <div className="text-muted-foreground">{icon ?? <Inbox className="size-7" />}</div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && <p className="max-w-md text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function LoadingRows({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-2 p-4">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-3">
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className="h-6 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------- section card ------------------------------ */

export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
  contentClassName,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <Card className={cn("gap-0 py-0 shadow-none", className)}>
      <CardHeader className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <CardTitle className="text-sm font-semibold">{title}</CardTitle>
          {description && <CardDescription className="mt-0.5 text-xs">{description}</CardDescription>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </CardHeader>
      <CardContent className={cn("p-4", contentClassName)}>{children}</CardContent>
    </Card>
  );
}

/* -------------------------------- AI notice -------------------------------- */

export function AiBanner({ text = "" }: { text?: string }) {
  const { language, translateUi } = useTranslation();
  return (
    <div className="flex items-start gap-2 rounded-md border border-ai/30 bg-ai/[0.06] px-3 py-2 text-xs text-ai-foreground">
      <Sparkles className="mt-0.5 size-3.5 shrink-0 text-ai" />
      <span>{language === "en" && text === "" ? "AI suggestions are advisory only. The final decision remains with the responsible officer." : translateUi(text)}</span>
    </div>
  );
}

export function ConfidenceChip({ value }: { value: number }) {
  const { language } = useTranslation();
  const pct = Math.round(value * 100);
  const tone = pct >= 75 ? "text-success" : pct >= 55 ? "text-warning-foreground" : "text-muted-foreground";
  return <span className={cn("text-[11px] font-medium tabular-nums", tone)}>{language === "en" ? "Confidence" : "विश्वासार्हता"} {pct}%</span>;
}

/* ------------------------------- definition -------------------------------- */

export function DefinitionList({
  items,
  columns = 2,
}: {
  items: { label: string; value: ReactNode }[];
  columns?: 1 | 2 | 3;
}) {
  return (
    <dl
      className={cn(
        "grid gap-x-6 gap-y-3",
        columns === 1 ? "grid-cols-1" : columns === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3",
      )}
    >
      {items.map((it) => (
        <div key={it.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{it.label}</dt>
          <dd className="mt-0.5 text-sm font-medium break-words text-foreground">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
