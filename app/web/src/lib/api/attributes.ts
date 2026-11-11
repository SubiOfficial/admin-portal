// SPEC-040. Industry attributes with a Hidden / Read / Edit access per role, served by web-api
// (ADR-015). The Org Admin configures them; every tenant role reads and writes item values, filtered
// by its access on the server (FR-ATTR-011). Keys and API fields never change; names are display-only.

import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { isModuleKey, type ModuleKey } from "@/lib/modules";
import { ApiError, apiFetch } from "./client";

/** FR-ATTR-002: the features that take attributes. Same strings as the module keys. */
export const FEATURE_KEYS = ["PROCEDURE", "ROUTINE", "INSPECTION", "TASK", "AUDIT", "BDA"] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export const ATTRIBUTE_KINDS = ["TEXT", "NUMBER", "DATE", "CHOICE", "BOOLEAN"] as const;
export type AttributeKind = (typeof ATTRIBUTE_KINDS)[number];

export const ATTRIBUTE_KIND_LABEL: Record<AttributeKind, string> = {
  TEXT: "Text",
  NUMBER: "Number",
  DATE: "Date",
  CHOICE: "Choice",
  BOOLEAN: "Yes or no",
};

export const ACCESS_LEVELS = ["HIDDEN", "READ", "EDIT"] as const;
export type Access = (typeof ACCESS_LEVELS)[number];

export const ACCESS_LABEL: Record<Access, string> = { HIDDEN: "Hidden", READ: "Read", EDIT: "Edit" };

/** FR-ATTR-010: the configurable roles. Org Admin is always Edit and is not in the matrix. */
export const ACCESS_ROLES = ["MANAGER", "SUPERVISOR", "EXPERT", "OPERATOR"] as const;
export type AccessRole = (typeof ACCESS_ROLES)[number];
export type AccessMatrix = Record<AccessRole, Access>;

export const ACCESS_ROLE_LABEL: Record<AccessRole, string> = {
  MANAGER: "Manager",
  SUPERVISOR: "Supervisor",
  EXPERT: "Expert",
  OPERATOR: "Operator",
};
const ACCESS_ROLE_SHORT: Record<AccessRole, string> = { MANAGER: "Mgr", SUPERVISOR: "Sup", EXPERT: "Exp", OPERATOR: "Op" };

/** US-001 AC-2: a new attribute's access when none is chosen. */
export const DEFAULT_ACCESS: AccessMatrix = { MANAGER: "EDIT", SUPERVISOR: "EDIT", EXPERT: "READ", OPERATOR: "READ" };

/** FR-ATTR-004. */
export const MAX_ACTIVE_ATTRIBUTES = 25;

export type AttributeValue = string | number | boolean;

export interface AttributeDefinition {
  id: string;
  feature: FeatureKey;
  key: string;
  label: string;
  kind: AttributeKind;
  options: string[];
  helpText: string | null;
  required: boolean;
  order: number;
  access: AccessMatrix;
  source: "PACK" | "ORG";
  archivedAt: string | null;
}

export interface VisibleAttribute {
  key: string;
  label: string;
  kind: AttributeKind;
  options: string[];
  helpText: string | null;
  required: boolean;
  order: number;
  access: "READ" | "EDIT";
  value: AttributeValue | null;
}

export interface ItemAttributes {
  feature: FeatureKey;
  contentId: string;
  attributes: VisibleAttribute[];
  /** Required, empty, and editable by the caller. */
  missingRequired: string[];
}

export interface AttributeInput {
  feature: FeatureKey;
  key: string;
  label: string;
  kind: AttributeKind;
  options: string[];
  helpText: string | null;
  required: boolean;
  access: AccessMatrix;
}

export interface AttributeUpdate {
  label: string;
  options: string[];
  helpText: string | null;
  required: boolean;
  order: number;
  access: AccessMatrix;
}

export function isFeatureKey(value: unknown): value is FeatureKey {
  return typeof value === "string" && (FEATURE_KEYS as readonly string[]).includes(value);
}

/** The feature a Work module's items belong to, or null for a module without attributes (Guides, Flix...). */
export function featureForModule(key: ModuleKey): FeatureKey | null {
  return isModuleKey(key) && isFeatureKey(key) ? key : null;
}

/** "Mgr Edit, Sup Edit, Exp Read, Op Hidden" for a table cell. */
export function accessSummary(access: AccessMatrix): string {
  return ACCESS_ROLES.map((r) => `${ACCESS_ROLE_SHORT[r]} ${ACCESS_LABEL[access[r] ?? "HIDDEN"]}`).join(", ");
}

/** Every SPEC-040 error code, in words. No em dash (CLAUDE.md 5h). */
export function attributeErrorMessage(error: unknown, fallback = "The change could not be saved. Try again.", labelFor?: (key: string) => string): string {
  if (!(error instanceof ApiError)) return fallback;
  const name = error.attribute ? (labelFor?.(error.attribute) ?? error.attribute) : null;
  switch (error.code) {
    case "UNKNOWN_FEATURE":
      return "That feature does not take attributes. Refresh the page.";
    case "CONTENT_NOT_FOUND":
      return "This item no longer exists.";
    case "ATTRIBUTE_NOT_EDITABLE":
      return name ? `Your role cannot change ${name}.` : "Your role cannot change one of these attributes.";
    case "UNKNOWN_ATTRIBUTE":
      return "One of the attributes is no longer available. Refresh and try again.";
    case "INVALID_ATTRIBUTE_VALUE":
      return name ? `The value for ${name} is not valid. Check it and try again.` : "One of the values is not valid. Check the entries and try again.";
    case "ATTRIBUTE_KEY_EXISTS":
      return "An attribute with this key already exists for this feature, maybe archived. Choose another key.";
    case "ATTRIBUTE_LIMIT_REACHED":
      return `This feature already has ${MAX_ACTIVE_ATTRIBUTES} active attributes. Archive one first.`;
    case "ATTRIBUTE_KEY_IMMUTABLE":
      return "An attribute's key cannot be changed.";
    case "ATTRIBUTE_KIND_IMMUTABLE":
      return "An attribute's kind cannot be changed.";
    case "ATTRIBUTE_NOT_FOUND":
      return "This attribute no longer exists. Refresh the page.";
    case "INVALID_ACCESS":
      return "The access settings are not valid. The Org Admin always has Edit.";
    case "INVALID_OPTIONS":
      return "A choice needs 2 to 30 different options of 60 characters or fewer.";
    case "REQUIRED_ATTRIBUTES_MISSING":
      return "Fill in the required attributes before submitting or publishing.";
    case "PLATFORM_ROLE_NO_TENANT_DATA":
      return "The Super Admin role cannot open customer data.";
  }
  if (error.status === 403) return "Your role cannot make this change.";
  if (error.status === 400) return "Check the details and try again.";
  return fallback;
}

// ---- Org Admin configuration (US-001) ----

const defsKey = (userId: string) => ["org-admin", "attributes", userId] as const;

/** All features' attributes, archived included, for the Configuration page. */
export function useOrgAttributes(userId: string) {
  return useQuery({
    queryKey: defsKey(userId),
    queryFn: () => apiFetch<AttributeDefinition[]>("/org-admin/attributes?includeArchived=true"),
  });
}

export function useAttributeMutations(userId: string) {
  const qc = useQueryClient();
  const refresh = () =>
    Promise.all([qc.invalidateQueries({ queryKey: defsKey(userId) }), qc.invalidateQueries({ queryKey: ["attributes"] })]);
  const base = "/org-admin/attributes";
  const create = useMutation({
    mutationFn: (input: AttributeInput) => apiFetch<AttributeDefinition>(base, { method: "POST", json: input }),
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: AttributeUpdate }) =>
      apiFetch<AttributeDefinition>(`${base}/${encodeURIComponent(id)}`, { method: "PUT", json: input }),
    onSuccess: refresh,
  });
  const archive = useMutation({
    mutationFn: (id: string) => apiFetch<void>(`${base}/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
  const restore = useMutation({
    mutationFn: (id: string) => apiFetch<AttributeDefinition>(`${base}/${encodeURIComponent(id)}/restore`, { method: "POST" }),
    onSuccess: refresh,
  });
  return {
    create: (input: AttributeInput) => create.mutateAsync(input),
    update: (id: string, input: AttributeUpdate) => update.mutateAsync({ id, input }),
    archive: (id: string) => archive.mutateAsync(id),
    restore: (id: string) => restore.mutateAsync(id),
  };
}

// ---- Item values (US-002, US-003) ----

const itemPath = (feature: FeatureKey, contentId: string) => `/attributes/${feature}/${encodeURIComponent(contentId)}`;
const itemKey = (userId: string, feature: FeatureKey, contentId: string | null) => ["attributes", "item", userId, feature, contentId] as const;

export function useItemAttributes(userId: string, feature: FeatureKey, contentId: string | null) {
  return useQuery({
    queryKey: itemKey(userId, feature, contentId),
    queryFn: () => apiFetch<ItemAttributes>(itemPath(feature, contentId as string)),
    enabled: contentId !== null,
  });
}

export function useSaveItemAttributes(userId: string, feature: FeatureKey, contentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values: Record<string, AttributeValue | null>) =>
      apiFetch<ItemAttributes>(itemPath(feature, contentId), { method: "PUT", json: { values } }),
    onSuccess: async (data) => {
      qc.setQueryData(itemKey(userId, feature, contentId), data);
      // The list badge (US-003 AC-4) may change with the values.
      await qc.invalidateQueries({ queryKey: ["attributes", "missing", userId, feature] });
    },
  });
}

/** The API takes at most this many ids per `missing` call (it answers 400 above that). */
export const MISSING_IDS_PER_CALL = 100;

/** Splits ids, in list order and without repeats, into chunks the API accepts. */
export function chunkIds(ids: readonly string[], size = MISSING_IDS_PER_CALL): string[][] {
  const unique = [...new Set(ids)];
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += size) chunks.push(unique.slice(i, i + size));
  return chunks;
}

/**
 * US-003 AC-4: which of these items miss required attributes the caller can see. Every row is covered:
 * the ids go in chunks of 100 in list order (PR 1576 review), so "Load more" adds a call for the new
 * rows and the earlier chunks stay cached.
 */
export function useMissingAttributes(userId: string, feature: FeatureKey | null, ids: readonly string[]) {
  const chunks = chunkIds(ids);
  return useQueries({
    queries: chunks.map((chunk) => ({
      queryKey: ["attributes", "missing", userId, feature, chunk],
      queryFn: () =>
        apiFetch<{ items: Record<string, string[]> }>(`/attributes/${feature}/missing`, { method: "POST", json: { ids: chunk } }),
      enabled: feature !== null,
      staleTime: 30 * 1000,
    })),
    combine: (results) => ({
      data: { items: Object.assign({}, ...results.map((r) => r.data?.items ?? {})) as Record<string, string[]> },
      isLoading: results.some((r) => r.isLoading),
    }),
  });
}
