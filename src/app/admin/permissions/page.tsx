"use client";
import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import { PageHeader, SectionCard, KpiCard, EmptyState } from "@/components/en/primitives";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/axios";
import { toast } from "sonner";
import { useAppSelector } from "@/lib/hooks";


// Generate ALL_PERMISSIONS statically based on MODULES
const MODULE_LABELS: Record<string, string> = {
  dashboard: "डॅशबोर्ड",
  letters: "पत्रव्यवहार",
  constituencies: "मतदारसंघ",
  complaints: "अर्ज",
  meetings: "बैठका",
  atr: "ATR",
  events: "कार्यक्रम",
  schemes: "योजना",
  press: "प्रसिद्धी",
  reports: "अहवाल",
  search: "शोध",
  notifications: "सूचना",
  admin: "प्रशासन",
  profile: "प्रोफाइल",
};

const ACTION_LABELS: Record<string, string> = {
  view: "पाहणे",
  create: "नोंदणी",
  edit: "संपादन",
  assign: "नियुक्ती",
  forward: "पाठवणे",
  approve: "मंजुरी",
  reject: "नाकारणे",
  escalate: "एस्कलेशन",
  close: "निकाली",
  delete: "हटवणे",
  export: "निर्यात",
  configure: "कॉन्फिगरेशन",
  publish: "प्रकाशन",
};

const MODULES_CONFIG = [
  { code: "dashboard", actions: ["view"] },
  { code: "letters", actions: ["view", "create", "edit", "assign", "forward", "escalate", "close", "delete", "export"] },
  { code: "constituencies", actions: ["view", "export"] },
  { code: "complaints", actions: ["view", "create", "edit", "assign", "escalate", "close", "export"] },
  { code: "meetings", actions: ["view", "create", "edit", "approve", "reject", "close", "export"] },
  { code: "atr", actions: ["view", "create", "edit", "approve", "reject", "close", "export"] },
  { code: "events", actions: ["view", "create", "edit", "approve", "reject", "close", "export"] },
  { code: "schemes", actions: ["view", "edit", "export"] },
  { code: "press", actions: ["view", "create", "edit", "approve", "reject", "publish", "export"] },
  { code: "reports", actions: ["view", "export"] },
  { code: "search", actions: ["view", "export"] },
  { code: "notifications", actions: ["view"] },
  { code: "admin", actions: ["view", "create", "edit", "configure", "export"] },
  { code: "profile", actions: ["view", "edit"] },
];

const ALL_PERMISSIONS = MODULES_CONFIG.flatMap(m => m.actions.map(a => `${m.code}:${a}` as string));

export default function PermissionsPage() {
  const router = useRouter();
  const { user } = useAppSelector((state: any) => state.auth);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);

  useEffect(() => {
    // if (!user?.role?.permissions?.["admin:configure"]) {
    //   toast.error("You don't have permission to view this page");
    //   router.push("/dashboard");
    //   return;
    // }
    fetchRoles();
  }, [router, user]);

  const fetchRoles = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/roles");
      if (res.data?.success) {
        const sorted = res.data.data;
        setRoles(sorted);
        if (sorted.length > 0 && !selectedRoleId) {
          setSelectedRoleId(sorted[0].id);
        }
      }
    } catch (err) {
      toast.error("Failed to load roles");
    } finally {
      setLoading(false);
    }
  };

  const role = useMemo(() => roles.find((r) => r.id === selectedRoleId) ?? null, [roles, selectedRoleId]);

  const grouped = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const p of ALL_PERMISSIONS) {
      const [mod] = p.split(":");
      if (!map.has(mod)) map.set(mod, []);
      map.get(mod)!.push(p);
    }
    return [...map.entries()];
  }, []);

  const toggle = async (perm: string) => {
    if (!role || role.isProtected) return;

    // Optimistic UI update
    const currentPermsArray = Object.keys(role.permissions || {}).filter(k => role.permissions[k]);
    const has = currentPermsArray.includes(perm);

    let newPermsObj = { ...role.permissions };
    if (has) {
      newPermsObj[perm] = false;
    } else {
      newPermsObj[perm] = true;
    }

    setRoles(prev => prev.map(r => r.id === role.id ? { ...r, permissions: newPermsObj } : r));

    try {
      await apiClient.put(`/roles/${role.id}/permissions`, { permissions: newPermsObj });
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update permissions");
      // Revert optimistic update
      fetchRoles();
    }
  };

  return (
    <>
      <PageHeader
        title="परवानगी व्यवस्थापन"
        subtitle="भूमिकानिहाय मॉड्यूल व क्रिया परवानग्यांचे नियंत्रण"
        breadcrumbs={[
          { label: "मुख्यपृष्ठ" },
          { label: "प्रशासन" },
          { label: "परवानगी व्यवस्थापन" },
        ]}
      />

      <div className="grid gap-3 p-4 sm:grid-cols-3 sm:p-6">
        <KpiCard label="एकूण भूमिका" value={roles.length} icon={<ShieldCheck className="size-4" />} />
        <KpiCard label="एकूण परवानग्या" value={ALL_PERMISSIONS.length} icon={<KeyRound className="size-4" />} />
        <KpiCard label="संरक्षित भूमिका" value={roles.filter((r) => r.isProtected).length} icon={<Lock className="size-4" />} />
      </div>

      <div className="grid gap-3 px-4 pb-6 sm:px-6 lg:grid-cols-[320px_1fr]">
        {/* role list */}
        <SectionCard title="भूमिका" description="भूमिका निवडून परवानग्या पाहा">
          <div className="grid gap-1.5 max-h-[calc(100vh-280px)] overflow-y-auto pr-1 pb-1">
            {roles.map((r) => {
              const activePermsCount = Object.values(r.permissions || {}).filter(Boolean).length;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoleId(r.id)}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors",
                    role?.id === r.id
                      ? "border-primary/50 bg-primary/[0.06]"
                      : "border-border hover:border-primary/30 hover:bg-accent",
                  )}
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 truncate text-xs font-medium">
                      {r.name}
                      {r.isProtected && <Lock className="size-3 shrink-0 text-muted-foreground" />}
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {activePermsCount} परवानग्या · {r.userCount || 0} वापरकर्ते
                    </span>
                  </span>
                  <Badge variant="outline" className="shrink-0 text-[10px] font-normal">
                    v1
                  </Badge>
                </button>
              );
            })}
          </div>
        </SectionCard>

        {/* permission matrix */}
        <SectionCard
          title={role ? `${role.name} — परवानग्या` : "परवानग्या"}
          {...(role
            ? {
              description: `${role.description || ''}`,
            }
            : {})}
        >
          {!role ? (
            <EmptyState title="भूमिका निवडा" description="डावीकडून भूमिका निवडून परवानग्या पाहा." />
          ) : (
            <div className="space-y-4">
              {role.isProtected && (
                <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                  ही संरक्षित भूमिका आहे — तिच्या परवानग्या बदलता येत नाहीत.
                </p>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                {grouped.map(([mod, perms]) => {
                  const rolePermKeys = Object.keys(role.permissions || {}).filter(k => role.permissions[k]);
                  const granted = perms.filter((p) => rolePermKeys.includes(p)).length;
                  return (
                    <div key={mod} className="rounded-lg border border-border p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-xs font-semibold">{MODULE_LABELS[mod] || mod}</p>
                        <span className="text-[10px] text-muted-foreground tabular-nums">
                          {granted}/{perms.length}
                        </span>
                      </div>
                      <div className="grid gap-1.5">
                        {perms.map((p) => {
                          const action = p.split(":")[1]!;
                          const checked = rolePermKeys.includes(p);
                          const disabled = role.isProtected;
                          return (
                            <label
                              key={p}
                              className={cn(
                                "flex items-center gap-2 rounded px-1.5 py-1 text-xs",
                                disabled ? "opacity-80" : "cursor-pointer hover:bg-accent",
                              )}
                            >
                              <Checkbox
                                checked={checked}
                                disabled={disabled}
                                onCheckedChange={() => toggle(p)}
                              />
                              <span>{ACTION_LABELS[action] ?? action}</span>
                              <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                                {p}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    </>
  );
}
