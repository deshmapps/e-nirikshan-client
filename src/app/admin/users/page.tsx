"use client";
import React, { useEffect, useState, useMemo } from "react";
import { ShieldAlert, UserCog, UserCheck, UserX, Users, Plus } from "lucide-react";
import { PageHeader, SectionCard, KpiCard, EmptyState } from "@/components/en/primitives";
import { DataTable, type Column } from "@/components/en/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiClient } from "@/lib/axios";
import { toast } from "sonner";
import { fmtDateTime } from "@/lib/en/format";
import { useTranslation } from "@/i18n/i18n";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  "ACTIVE": "default",
  "INACTIVE": "secondary",
  "LOCKED": "destructive",
};

const STATUS_LABELS: Record<string, string> = {
  "ACTIVE": "सक्रिय",
  "INACTIVE": "निष्क्रिय",
  "LOCKED": "स्थगित",
};

export default function UserManagementPage() {
  const { translateUi } = useTranslation();
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editing, setEditing] = useState<any | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [usersRes, rolesRes] = await Promise.all([
        apiClient.get("/users"),
        apiClient.get("/roles")
      ]);
      if (usersRes.data?.success) setUsers(usersRes.data.data);
      if (rolesRes.data?.success) setRoles(rolesRes.data.data);
    } catch (err) {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(() => {
    if (!users) return [];
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role_id !== roleFilter) return false;
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.designation?.name?.toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter, statusFilter]);

  const paged = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );

  const counts = {
    total: users?.length ?? 0,
    active: users?.filter((u) => u.status === "ACTIVE").length ?? 0,
    inactive: users?.filter((u) => u.status === "INACTIVE").length ?? 0,
    suspended: users?.filter((u) => u.status === "LOCKED").length ?? 0,
  };

  const columns: Column<any>[] = [
    {
      key: "name",
      header: translateUi("वापरकर्ता"),
      render: (u) => (
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{u.name}</p>
          <p className="truncate text-xs text-muted-foreground">{u.designation?.name || "—"}</p>
        </div>
      ),
    },
    {
      key: "email",
      header: translateUi("ई-मेल"),
      render: (u) => <span className="font-mono text-xs">{u.email}</span>,
    },
    {
      key: "role",
      header: translateUi("भूमिका"),
      render: (u) => (
        <Badge variant="outline" className="text-xs font-normal">
          {u.role?.name || "—"}
        </Badge>
      ),
    },
    { 
      key: "department", 
      header: translateUi("विभाग"), 
      render: (u) => <span className="text-xs">{u.department?.name || "—"}</span> 
    },
    {
      key: "status",
      header: translateUi("स्थिती"),
      render: (u) => <Badge variant={STATUS_VARIANT[u.status] || "default"}>{STATUS_LABELS[u.status] || u.status}</Badge>,
    },
    {
      key: "lastLogin",
      header: translateUi("शेवटचा प्रवेश"),
      render: (u) => (
        <span className="text-xs text-muted-foreground">
          {u.last_login ? fmtDateTime(u.last_login) : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (u) => (
        <Button size="sm" variant="outline" onClick={() => setEditing(u)}>
          <UserCog className="size-3.5 mr-1.5" /> {translateUi("संपादित करा")}
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={translateUi("वापरकर्ता व्यवस्थापन")}
        subtitle={translateUi("वापरकर्ता खाती, भूमिका व प्रवेश स्थितीचे नियंत्रण")}
        breadcrumbs={[
          { label: translateUi("मुख्यपृष्ठ") },
          { label: translateUi("प्रशासन") },
          { label: translateUi("वापरकर्ता व्यवस्थापन") },
        ]}
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus className="mr-2 size-4" /> {translateUi("नवीन वापरकर्ता")}
          </Button>
        }
      />

      <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
        <KpiCard label={translateUi("एकूण वापरकर्ते")} value={counts.total} icon={<Users className="size-4" />} />
        <KpiCard label={translateUi("सक्रिय")} value={counts.active} icon={<UserCheck className="size-4" />} tone="success" />
        <KpiCard label={translateUi("निष्क्रिय")} value={counts.inactive} icon={<UserX className="size-4" />} />
        <KpiCard label={translateUi("स्थगित")} value={counts.suspended} icon={<ShieldAlert className="size-4" />} tone="danger" />
      </div>

      <div className="px-4 pb-6 sm:px-6">
        <SectionCard title={translateUi("वापरकर्ता नोंदवही")} description={translateUi("शोध, भूमिका व स्थितीनुसार गाळणी करा")}>
          <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_200px_160px]">
            <Input
              placeholder={translateUi("नाव, ई-मेल शोधा…")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              value={roleFilter}
              onValueChange={(v) => {
                setRoleFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={translateUi("भूमिका")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{translateUi("सर्व भूमिका")}</SelectItem>
                {roles?.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    <span data-no-translate>{r.name}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={translateUi("स्थिती")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{translateUi("सर्व स्थिती")}</SelectItem>
                <SelectItem value="ACTIVE">{translateUi("सक्रिय")}</SelectItem>
                <SelectItem value="INACTIVE">{translateUi("निष्क्रिय")}</SelectItem>
                <SelectItem value="LOCKED">{translateUi("स्थगित")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DataTable
            columns={columns}
            rows={paged}
            total={filtered.length}
            page={page}
            pageSize={pageSize}
            loading={loading}
            onPageChange={setPage}
            onPageSizeChange={(s) => {
              setPageSize(s);
              setPage(1);
            }}
            rowKey={(u) => u.id}
            emptyTitle={translateUi("वापरकर्ते आढळले नाहीत")}
            emptyDescription={translateUi("शोध व गाळणी निकाल बदलून पुन्हा प्रयत्न करा.")}
          />
        </SectionCard>
      </div>

      {editing && roles && (
        <EditUserDialog
          user={editing}
          roles={roles}
          onClose={() => setEditing(null)}
          onSuccess={fetchData}
        />
      )}

      {adding && roles && (
        <CreateUserDialog
          roles={roles}
          onClose={() => setAdding(false)}
          onSuccess={fetchData}
        />
      )}
    </>
  );
}

function CreateUserDialog({
  roles,
  onClose,
  onSuccess
}: {
  roles: any[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { translateUi } = useTranslation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState<string>("");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name || !email || !phone || !password || !roleId) {
      toast.error("Please fill all required fields");
      return;
    }
    try {
      setSaving(true);
      await apiClient.post("/users", {
        name,
        email,
        phone,
        password,
        role_id: roleId
      });
      toast.success("User created successfully");
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to create user");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{translateUi("नवीन वापरकर्ता जोडा")}</DialogTitle>
          <DialogDescription>
            {translateUi("नवीन वापरकर्ता तयार करण्यासाठी खालील माहिती भरा.")}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs">{translateUi("नाव")} <span className="text-destructive">*</span></Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={translateUi("उदा. अमित देशमुख")}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{translateUi("ई-मेल")} <span className="text-destructive">*</span></Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={translateUi("उदा. amit@example.com")}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{translateUi("फोन नंबर")} <span className="text-destructive">*</span></Label>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={translateUi("उदा. 9876543210")}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{translateUi("पासवर्ड")} <span className="text-destructive">*</span></Label>
            <Input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={translateUi("पासवर्ड प्रविष्ट करा")}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{translateUi("भूमिका")} <span className="text-destructive">*</span></Label>
            <Select value={roleId} onValueChange={(v) => setRoleId(v)}>
              <SelectTrigger>
                <SelectValue placeholder={translateUi("भूमिका निवडा")} />
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    <span data-no-translate>
                    {r.name}
                    {r.isProtected ? translateUi(" (संरक्षित)") : ""}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {translateUi("रद्द करा")}
          </Button>
          <Button onClick={save} disabled={saving || !name || !email || !phone || !password || !roleId}>
            {translateUi("जतन करा")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditUserDialog({
  user,
  roles,
  onClose,
  onSuccess
}: {
  user: any;
  roles: any[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { translateUi } = useTranslation();
  const [name, setName] = useState<string>(user.name || "");
  const [roleId, setRoleId] = useState<string>(user.role_id || "");
  const [status, setStatus] = useState<string>(user.status || "ACTIVE");
  const [phone, setPhone] = useState<string>(user.phone || "");
  const [password, setPassword] = useState<string>("");
  const [saving, setSaving] = useState(false);

  async function save() {
    try {
      setSaving(true);
      await apiClient.put(`/users/${user.id}`, {
        name: name,
        role_id: roleId,
        status: status,
        ...(phone && { phone }),
        ...(password && { password }),
      });
      toast.success("User updated successfully");
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update user");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{translateUi("वापरकर्ता संपादित करा")}</DialogTitle>
          <DialogDescription>
            {user.email}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs">{translateUi("नाव")} <span className="text-destructive">*</span></Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={translateUi("उदा. अमित देशमुख")}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{translateUi("फोन नंबर")}</Label>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={translateUi("उदा. 9876543210")}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{translateUi("नवीन पासवर्ड (ऐच्छिक)")}</Label>
            <Input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={translateUi("बदलण्यासाठी प्रविष्ट करा")}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{translateUi("भूमिका")}</Label>
            <Select value={roleId} onValueChange={(v) => setRoleId(v)}>
              <SelectTrigger>
                <SelectValue placeholder={translateUi("निवडा")} />
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    <span data-no-translate>
                    {r.name}
                    {r.isProtected ? translateUi(" (संरक्षित)") : ""}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{translateUi("स्थिती")}</Label>
            <Select value={status} onValueChange={(v) => setStatus(v)}>
              <SelectTrigger>
                <SelectValue placeholder={translateUi("निवडा")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">{translateUi("सक्रिय")}</SelectItem>
                <SelectItem value="INACTIVE">{translateUi("निष्क्रिय")}</SelectItem>
                <SelectItem value="LOCKED">{translateUi("स्थगित")}</SelectItem>
              </SelectContent>
            </Select>
            {status !== "ACTIVE" && (
              <p className="text-[11px] text-muted-foreground">
                {translateUi("निष्क्रिय/स्थगित वापरकर्त्यास प्रणालीत प्रवेश मिळणार नाही.")}
              </p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {translateUi("रद्द करा")}
          </Button>
          <Button onClick={save} disabled={saving || !name}>
            {translateUi("जतन करा")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
