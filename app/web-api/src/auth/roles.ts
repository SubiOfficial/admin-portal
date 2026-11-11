// The AiQMate roles, as api-service stores them (enum Role). The role names in dev headers may be
// PascalCase (SuperAdmin) as the mobile app and the portal send them.

export const ROLES = ['SUPER_ADMIN', 'ORG_ADMIN', 'MANAGER', 'SUPERVISOR', 'OPERATOR', 'EXPERT'] as const;
export type Role = (typeof ROLES)[number];

/** Every role that works inside an organisation (not the platform's Super Admin). */
export const TENANT_ROLES: readonly Role[] = ['ORG_ADMIN', 'MANAGER', 'SUPERVISOR', 'EXPERT', 'OPERATOR'];

const PASCAL: Record<string, Role> = {
  SuperAdmin: 'SUPER_ADMIN',
  OrgAdmin: 'ORG_ADMIN',
  Manager: 'MANAGER',
  Supervisor: 'SUPERVISOR',
  Operator: 'OPERATOR',
  Expert: 'EXPERT',
};

export function toRole(value: string | null | undefined): Role | null {
  if (!value) return null;
  const v = value.trim();
  if ((ROLES as readonly string[]).includes(v)) return v as Role;
  if (PASCAL[v]) return PASCAL[v];
  const upper = v.toUpperCase().replace(/[^A-Z]/g, '');
  for (const r of ROLES) if (r.replace(/_/g, '') === upper) return r;
  return null;
}
