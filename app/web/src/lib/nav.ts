// SPEC-036 FR-WEB-030..032. The portal's modules, who sees each, and which are built.
// Adding a module is a row here. An unbuilt row is shown only where SHOW_UNBUILT is true.

import { enabledModules, moduleName, type EffectiveMetadata } from "@/lib/api/metadata";
import type { Role } from "@/lib/auth/roles";
import { effectiveRoles, hasAnyRole } from "@/lib/auth/roles";
import { MODULE_REGISTRY, moduleHref, type ModuleIcon } from "@/lib/modules";

export type NavIcon =
  | "dashboard"
  | "platform"
  | "monitoring"
  | "trail"
  | "contacts"
  | "approvals"
  | "hierarchy"
  | "users"
  | "org"
  | "subscription"
  | "notifications"
  | "expert"
  | "reports"
  | "settings"
  | ModuleIcon;

export interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: NavIcon;
  roles: readonly Role[];
  built: boolean;
  /** One line for the Not built yet page: what the module will do and where it is specified. */
  summary: string;
}

// ADR-012 §7 / FR-WEB-013 (2026-11-03): SUPER_ADMIN is the platform role and appears ONLY on
// platform rows. Every row that shows a customer's data lists tenant roles only; the Org Admin is
// the admin inside an organisation. nav.test.ts fails if SUPER_ADMIN is added to a tenant row.
const ORG_ADMIN_ONLY: readonly Role[] = ["ORG_ADMIN"];
const APPROVERS: readonly Role[] = ["ORG_ADMIN", "MANAGER", "SUPERVISOR"];
const ALL_TENANT: readonly Role[] = ["ORG_ADMIN", "MANAGER", "SUPERVISOR", "EXPERT"];
const PLATFORM: readonly Role[] = ["SUPER_ADMIN"];

export const NAV_ITEMS: readonly NavItem[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    icon: "dashboard",
    roles: ALL_TENANT,
    built: true,
    summary: "Counts across the organisation and your team's recent work.",
  },
  {
    key: "users",
    label: "Users",
    href: "/users",
    icon: "users",
    roles: ORG_ADMIN_ONLY,
    built: true,
    summary: "Manage users in your organisation: invite, suspend, reactivate and assign roles.",
  },
  {
    key: "billing",
    label: "Billing",
    href: "/billing",
    icon: "subscription",
    roles: ORG_ADMIN_ONLY,
    built: true,
    summary: "Your subscription plan, seat usage and billing details.",
  },
  {
    key: "trail",
    label: "Activity Trail",
    href: "/activity-trail",
    icon: "trail",
    roles: ORG_ADMIN_ONLY,
    built: true,
    summary: "Who did what and when: tasks, people, content and audits.",
  },
  {
    key: "configuration",
    label: "Configuration",
    href: "/configuration",
    icon: "settings",
    roles: ORG_ADMIN_ONLY,
    built: true,
    summary: "Your organisation's names for each module, which modules are on, and custom fields.",
  },
  {
    key: "platform",
    label: "Platform",
    href: "/platform",
    icon: "platform",
    roles: PLATFORM,
    built: true,
    summary: "Platform insights across all tenants: subscriptions, seats, adoption and trends. No customer data.",
  },
  {
    key: "tenants",
    label: "Tenants",
    href: "/tenants",
    icon: "org",
    roles: PLATFORM,
    built: true,
    summary: "Every customer organisation: subscription, seats, contacts and aggregate usage.",
  },
  {
    key: "approvals",
    label: "Approvals",
    href: "/pending-approvals",
    icon: "approvals",
    roles: ORG_ADMIN_ONLY,
    built: true,
    summary: "Review and decide submissions waiting for approval.",
  },
  {
    key: "settings",
    label: "Settings",
    href: "/settings",
    icon: "settings",
    roles: ORG_ADMIN_ONLY,
    built: true,
    summary: "Time zone and display preferences for the portal.",
  },
];

/** The entries a user with `roles` sees. Unbuilt entries are left out unless `showUnbuilt`. */
export function navFor(roles: readonly Role[], showUnbuilt: boolean): NavItem[] {
  const mine = effectiveRoles(roles);
  return NAV_ITEMS.filter((i) => hasAnyRole(mine, i.roles) && (i.built || showUnbuilt));
}

export function unbuiltItem(key: string): NavItem | undefined {
  return NAV_ITEMS.find((i) => i.key === key && !i.built);
}

// ---- SPEC-039 US-001: the Work section, built from the tenant's metadata ----

/** FR-MD-020: who may open a module page. Tenant roles only; never the Super Admin (ADR-012 §7). */
export const WORK_ROLES: readonly Role[] = ALL_TENANT;

export const WORK_KEY_PREFIX = "work-";

/**
 * The enabled modules in the tenant's order with its plural names. A module without a portal page
 * appears only where `showUnbuilt` is true (FR-MD-021, CLAUDE.md 5i). A Super Admin gets none.
 */
export function workNavFor(roles: readonly Role[], showUnbuilt: boolean, meta: EffectiveMetadata | undefined): NavItem[] {
  if (!hasAnyRole(effectiveRoles(roles), WORK_ROLES)) return [];
  return enabledModules(meta)
    .map((key) => MODULE_REGISTRY[key])
    .filter((m) => m.source !== null || showUnbuilt)
    .map((m) => ({
      key: `${WORK_KEY_PREFIX}${m.slug}`,
      label: moduleName(meta, m.key, "plural"),
      href: moduleHref(m.key),
      icon: m.icon,
      roles: WORK_ROLES,
      built: m.source !== null,
      summary: `${m.plural} of your organisation.`,
    }));
}

export interface NavSection {
  id: "top" | "work" | "admin" | "insights" | "other";
  /** Shown as a section header; the first section has none. */
  title: string | null;
  items: NavItem[];
}

const INSIGHTS_KEYS = new Set(["trail"]);
const ADMIN_KEYS = new Set(["configuration", "approvals", "users", "billing", "platform", "tenants", "settings"]);

export function navSections(roles: readonly Role[], showUnbuilt: boolean, meta: EffectiveMetadata | undefined): NavSection[] {
  const all = navFor(roles, showUnbuilt);
  const insights = all.filter((i) => INSIGHTS_KEYS.has(i.key));
  const admin = all.filter((i) => ADMIN_KEYS.has(i.key));
  const other = all.filter((i) => i.key !== "dashboard" && !INSIGHTS_KEYS.has(i.key) && !ADMIN_KEYS.has(i.key));
  const sections: NavSection[] = [
    { id: "top", title: null, items: all.filter((i) => i.key === "dashboard") },
    { id: "work", title: "Work", items: workNavFor(roles, showUnbuilt, meta) },
    ...(insights.length > 0 ? [{ id: "insights" as const, title: "Insights", items: insights }] : []),
    ...(admin.length > 0 ? [{ id: "admin" as const, title: "Administration", items: admin }] : []),
    ...(other.length > 0 ? [{ id: "other" as const, title: null, items: other }] : []),
  ];
  return sections.filter((s) => s.items.length > 0);
}
