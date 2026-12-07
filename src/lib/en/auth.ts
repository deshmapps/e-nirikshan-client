import type { Permission, ModuleCode } from "./types";

export interface AuditContext {
  actorId: string;
  actorName: string;
  actorRole: string;
}

export const auditCtx = (): AuditContext => ({
  actorId: "admin",
  actorName: "प्रशासक",
  actorRole: "SUPER_ADMIN",
});

export const requireAuth = () => {};

export function can(_permission?: Permission | string): boolean {
  return true;
}

export function canModule(_module?: ModuleCode | string): boolean {
  return true;
}

export const currentUser = () => ({
  id: "usr-admin",
  nameMr: "प्रशासक",
  role: "SUPER_ADMIN",
  employeeId: "EMP001",
});

export const currentRole = () => ({
  code: "SUPER_ADMIN",
  nameMr: "सुपर अ‍ॅडमिन",
});
