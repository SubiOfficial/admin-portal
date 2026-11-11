// SPEC-040 pure rules: features, access, definitions and values. No I/O, so every rule is unit-tested.
// No user-facing message here contains an em dash (CLAUDE.md 5h).

import { ApiError } from '../common/api-error';
import { Role } from '../auth/roles';

export const FEATURES = ['PROCEDURE', 'ROUTINE', 'INSPECTION', 'TASK', 'AUDIT', 'BDA'] as const;
export type FeatureKey = (typeof FEATURES)[number];

export const KINDS = ['TEXT', 'NUMBER', 'DATE', 'CHOICE', 'BOOLEAN'] as const;
export type AttributeKind = (typeof KINDS)[number];

export const ACCESS_LEVELS = ['HIDDEN', 'READ', 'EDIT'] as const;
export type Access = (typeof ACCESS_LEVELS)[number];

/** The roles whose access is configurable. ORG_ADMIN is always EDIT; SUPER_ADMIN has no tenant access. */
export const MATRIX_ROLES = ['MANAGER', 'SUPERVISOR', 'EXPERT', 'OPERATOR'] as const;
export type MatrixRole = (typeof MATRIX_ROLES)[number];
export type AccessMatrix = Record<MatrixRole, Access>;

/** US-001 AC-2: a new attribute with no access given. */
export const DEFAULT_ACCESS: AccessMatrix = { MANAGER: 'EDIT', SUPERVISOR: 'EDIT', EXPERT: 'READ', OPERATOR: 'READ' };

export const MAX_ACTIVE_PER_FEATURE = 25;
export const KEY_PATTERN = /^[a-z][a-z0-9_]{1,39}$/;
export const MAX_TEXT_VALUE = 500;

export type AttributeValue = string | number | boolean;

/** The fields of a stored definition the rules need (a Prisma AttributeDef row fits). */
export interface DefinitionLike {
  key: string;
  label: string;
  kind: AttributeKind;
  options: string[];
  helpText: string | null;
  required: boolean;
  sortOrder: number;
  access: unknown;
  archivedAt: Date | null;
}

export function toFeature(value: string | undefined | null): FeatureKey {
  const v = (value ?? '').trim().toUpperCase();
  if ((FEATURES as readonly string[]).includes(v)) return v as FeatureKey;
  throw new ApiError(400, 'UNKNOWN_FEATURE', 'This feature does not take attributes.');
}

/** A stored matrix, read defensively: anything missing or malformed counts as HIDDEN. */
export function readMatrix(stored: unknown): AccessMatrix {
  const src = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {};
  const out = {} as AccessMatrix;
  for (const role of MATRIX_ROLES) {
    const v = src[role];
    out[role] = (ACCESS_LEVELS as readonly unknown[]).includes(v) ? (v as Access) : 'HIDDEN';
  }
  return out;
}

/** FR-ATTR-010: the caller's access to one attribute. */
export function accessFor(role: Role, matrix: unknown): Access {
  if (role === 'ORG_ADMIN') return 'EDIT';
  if (role === 'SUPER_ADMIN') return 'HIDDEN';
  return readMatrix(matrix)[role as MatrixRole] ?? 'HIDDEN';
}

/**
 * Validates an access matrix from a request. Only the four configurable roles, each HIDDEN, READ or
 * EDIT; ORG_ADMIN or any other key answers 400 INVALID_ACCESS. Missing roles take `base`.
 */
export function parseAccess(input: unknown, base: AccessMatrix = DEFAULT_ACCESS): AccessMatrix {
  if (input === undefined || input === null) return { ...base };
  if (typeof input !== 'object' || Array.isArray(input)) throw invalidAccess();
  const out: AccessMatrix = { ...base };
  for (const [role, level] of Object.entries(input as Record<string, unknown>)) {
    if (!(MATRIX_ROLES as readonly string[]).includes(role)) throw invalidAccess();
    if (!(ACCESS_LEVELS as readonly unknown[]).includes(level)) throw invalidAccess();
    out[role as MatrixRole] = level as Access;
  }
  return out;
}

function invalidAccess(): ApiError {
  return new ApiError(
    400,
    'INVALID_ACCESS',
    'Access is set for Manager, Supervisor, Expert and Operator only, each Hidden, Read or Edit. The Org Admin always has Edit.',
  );
}

export function parseKind(value: unknown): AttributeKind {
  if ((KINDS as readonly unknown[]).includes(value)) return value as AttributeKind;
  throw new ApiError(400, 'VALIDATION_FAILED', 'Kind must be TEXT, NUMBER, DATE, CHOICE or BOOLEAN.');
}

export function parseKey(value: unknown): string {
  if (typeof value === 'string' && KEY_PATTERN.test(value)) return value;
  throw new ApiError(400, 'VALIDATION_FAILED', 'The key must start with a lower-case letter and use 2 to 40 lower-case letters, digits or underscores.');
}

export function parseLabel(value: unknown): string {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length >= 1 && v.length <= 60) return v;
  throw new ApiError(400, 'VALIDATION_FAILED', 'The label must be 1 to 60 characters.');
}

export function parseHelpText(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new ApiError(400, 'VALIDATION_FAILED', 'Help text must be text.');
  const v = value.trim();
  if (v.length > 160) throw new ApiError(400, 'VALIDATION_FAILED', 'Help text can be at most 160 characters.');
  return v || null;
}

/** FR-ATTR-003: CHOICE takes 2 to 30 unique options of 1 to 60 characters; other kinds take none. */
export function parseOptions(kind: AttributeKind, value: unknown): string[] {
  const list = value === undefined || value === null ? [] : value;
  if (!Array.isArray(list) || list.some((o) => typeof o !== 'string')) throw invalidOptions();
  const options = (list as string[]).map((o) => o.trim());
  if (kind !== 'CHOICE') {
    if (options.length > 0) throw invalidOptions();
    return [];
  }
  const unique = new Set(options.map((o) => o.toLowerCase()));
  if (options.length < 2 || options.length > 30 || unique.size !== options.length || options.some((o) => o.length < 1 || o.length > 60)) {
    throw invalidOptions();
  }
  return options;
}

function invalidOptions(): ApiError {
  return new ApiError(400, 'INVALID_OPTIONS', 'A choice needs 2 to 30 different options of 1 to 60 characters. Other kinds take no options.');
}

export function parseBoolean(value: unknown, field: string): boolean {
  if (typeof value === 'boolean') return value;
  throw new ApiError(400, 'VALIDATION_FAILED', `${field} must be true or false.`);
}

export function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
}

/**
 * FR-ATTR-003: one value checked against its definition. Returns the value to store, or null to
 * clear it. Throws 400 INVALID_ATTRIBUTE_VALUE naming the attribute.
 */
export function normaliseValue(def: Pick<DefinitionLike, 'key' | 'label' | 'kind' | 'options'>, value: unknown): AttributeValue | null {
  if (value === null) return null;
  const bad = (why: string) => new ApiError(400, 'INVALID_ATTRIBUTE_VALUE', `${def.label} ${why}`, { attribute: def.key });
  switch (def.kind) {
    case 'TEXT': {
      if (typeof value !== 'string') throw bad('must be text.');
      const v = value.trim();
      if (v.length > MAX_TEXT_VALUE) throw bad(`can be at most ${MAX_TEXT_VALUE} characters.`);
      return v === '' ? null : v;
    }
    case 'NUMBER':
      if (typeof value !== 'number' || !Number.isFinite(value)) throw bad('must be a number.');
      return value;
    case 'DATE': {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw bad('must be a date.');
      const d = new Date(`${value}T00:00:00Z`);
      if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) throw bad('must be a real date.');
      return value;
    }
    case 'CHOICE':
      if (typeof value !== 'string' || !def.options.includes(value)) throw bad('must be one of its options.');
      return value;
    case 'BOOLEAN':
      if (typeof value !== 'boolean') throw bad('must be yes or no.');
      return value;
    default:
      throw bad('has an unknown kind.');
  }
}

export interface VisibleAttribute {
  key: string;
  label: string;
  kind: AttributeKind;
  options: string[];
  helpText: string | null;
  required: boolean;
  order: number;
  access: 'READ' | 'EDIT';
  value: AttributeValue | null;
}

/** FR-ATTR-011: the active attributes this role may see, in order, with their values. */
export function visibleAttributes(defs: DefinitionLike[], role: Role, stored: Record<string, unknown>): VisibleAttribute[] {
  return defs
    .filter((d) => d.archivedAt === null)
    .map((d) => ({ d, access: accessFor(role, d.access) }))
    .filter((x): x is { d: DefinitionLike; access: 'READ' | 'EDIT' } => x.access !== 'HIDDEN')
    .sort((a, b) => a.d.sortOrder - b.d.sortOrder || a.d.key.localeCompare(b.d.key))
    .map(({ d, access }) => ({
      key: d.key,
      label: d.label,
      kind: d.kind,
      options: d.options,
      helpText: d.helpText,
      required: d.required,
      order: d.sortOrder,
      access,
      value: (stored[d.key] as AttributeValue | undefined) ?? null,
    }));
}

/** US-003: required, empty, and editable by the caller. */
export function missingRequired(visible: VisibleAttribute[]): string[] {
  return visible.filter((a) => a.required && a.access === 'EDIT' && isEmpty(a.value)).map((a) => a.key);
}

/** The bulk list flag (contract: keys the caller can see). */
export function missingRequiredVisible(visible: VisibleAttribute[]): string[] {
  return visible.filter((a) => a.required && isEmpty(a.value)).map((a) => a.key);
}

/**
 * US-002 / FR-ATTR-012: applies a write all-or-nothing. A key the caller cannot see (or that does
 * not exist) answers 400 UNKNOWN_ATTRIBUTE, the same answer for both, so hidden attributes are not
 * revealed; a READ attribute answers 403 ATTRIBUTE_NOT_EDITABLE. Values the caller does not name,
 * including ones they cannot see, are kept unchanged. Returns the new stored object.
 */
export function applyWrite(
  defs: DefinitionLike[],
  role: Role,
  stored: Record<string, unknown>,
  input: unknown,
): Record<string, AttributeValue> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, 'VALIDATION_FAILED', 'Send the values as an object of attribute keys.');
  }
  const byKey = new Map(defs.filter((d) => d.archivedAt === null).map((d) => [d.key, d]));
  const next: Record<string, AttributeValue> = {};
  for (const [k, v] of Object.entries(stored)) {
    if (v !== null && v !== undefined) next[k] = v as AttributeValue;
  }
  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    const def = byKey.get(key);
    const access = def ? accessFor(role, def.access) : 'HIDDEN';
    if (!def || access === 'HIDDEN') {
      throw new ApiError(400, 'UNKNOWN_ATTRIBUTE', 'This attribute does not exist on this item.', { attribute: key });
    }
    if (access !== 'EDIT') {
      throw new ApiError(403, 'ATTRIBUTE_NOT_EDITABLE', `Your role can read ${def.label} but cannot change it.`, { attribute: key });
    }
    const value = normaliseValue(def, raw);
    if (value === null) delete next[key];
    else next[key] = value;
  }
  return next;
}
