import { readFileSync } from 'fs';
import { join } from 'path';
import { ApiError } from '../../common/api-error';
import {
  DEFAULT_ACCESS,
  DefinitionLike,
  accessFor,
  applyWrite,
  missingRequired,
  missingRequiredVisible,
  normaliseValue,
  parseAccess,
  parseOptions,
  toFeature,
  visibleAttributes,
} from '../attribute.logic';
import { GENERAL_MANUFACTURING_ATTRIBUTES, attributePackFor } from '../packs/general-manufacturing.attributes';

function def(p: Partial<DefinitionLike> & { key: string }): DefinitionLike {
  return {
    label: p.key,
    kind: 'TEXT',
    options: [],
    helpText: null,
    required: false,
    sortOrder: 0,
    access: { MANAGER: 'EDIT', SUPERVISOR: 'EDIT', EXPERT: 'READ', OPERATOR: 'HIDDEN' },
    archivedAt: null,
    ...p,
  };
}

function code(fn: () => unknown): { status: number; body: any } {
  try {
    fn();
  } catch (e) {
    if (e instanceof ApiError) return { status: e.getStatus(), body: e.getResponse() };
    throw e;
  }
  throw new Error('expected an ApiError');
}

describe('SPEC-040 access (FR-ATTR-010)', () => {
  it('the Org Admin is always EDIT, the Super Admin never sees anything', () => {
    const matrix = { MANAGER: 'HIDDEN', SUPERVISOR: 'HIDDEN', EXPERT: 'HIDDEN', OPERATOR: 'HIDDEN' };
    expect(accessFor('ORG_ADMIN', matrix)).toBe('EDIT');
    expect(accessFor('SUPER_ADMIN', { MANAGER: 'EDIT' })).toBe('HIDDEN');
  });

  it('reads each configurable role from the matrix; a broken matrix counts as HIDDEN', () => {
    expect(accessFor('EXPERT', { EXPERT: 'READ' })).toBe('READ');
    expect(accessFor('OPERATOR', { OPERATOR: 'nonsense' })).toBe('HIDDEN');
    expect(accessFor('MANAGER', null)).toBe('HIDDEN');
  });

  it('defaults a new attribute to Manager EDIT, Supervisor EDIT, Expert READ, Operator READ (US-001 AC-2)', () => {
    expect(parseAccess(undefined)).toEqual({ MANAGER: 'EDIT', SUPERVISOR: 'EDIT', EXPERT: 'READ', OPERATOR: 'READ' });
    expect(parseAccess({ OPERATOR: 'HIDDEN' })).toEqual({ ...DEFAULT_ACCESS, OPERATOR: 'HIDDEN' });
  });

  it.each([{ ORG_ADMIN: 'EDIT' }, { SUPER_ADMIN: 'READ' }, { MANAGER: 'WRITE' }, { OWNER: 'EDIT' }, ['EDIT'], 'EDIT'])(
    'refuses %j with 400 INVALID_ACCESS (US-001 AC-3)',
    (input) => {
      expect(code(() => parseAccess(input))).toMatchObject({ status: 400, body: { code: 'INVALID_ACCESS' } });
    },
  );
});

describe('SPEC-040 definitions', () => {
  it('a choice needs 2 to 30 different options; other kinds take none', () => {
    expect(parseOptions('CHOICE', [' A ', 'B'])).toEqual(['A', 'B']);
    expect(code(() => parseOptions('CHOICE', ['A'])).body.code).toBe('INVALID_OPTIONS');
    expect(code(() => parseOptions('CHOICE', ['A', 'a'])).body.code).toBe('INVALID_OPTIONS');
    expect(code(() => parseOptions('TEXT', ['A', 'B'])).body.code).toBe('INVALID_OPTIONS');
    expect(parseOptions('NUMBER', undefined)).toEqual([]);
  });

  it('knows the six features and nothing else', () => {
    expect(toFeature('bda')).toBe('BDA');
    expect(code(() => toFeature('FLIX')).body.code).toBe('UNKNOWN_FEATURE');
  });
});

describe('SPEC-040 values per kind (FR-ATTR-003)', () => {
  const text = { key: 't', label: 'Note', kind: 'TEXT' as const, options: [] };
  it.each([
    [{ ...text }, '  hi ', 'hi'],
    [{ ...text }, '   ', null],
    [{ key: 'n', label: 'N', kind: 'NUMBER' as const, options: [] }, 12.5, 12.5],
    [{ key: 'd', label: 'D', kind: 'DATE' as const, options: [] }, '2026-02-28', '2026-02-28'],
    [{ key: 'c', label: 'C', kind: 'CHOICE' as const, options: ['A', 'B'] }, 'B', 'B'],
    [{ key: 'b', label: 'B', kind: 'BOOLEAN' as const, options: [] }, false, false],
    [{ ...text }, null, null],
  ])('accepts %j = %j', (d, input, out) => {
    expect(normaliseValue(d, input)).toEqual(out);
  });

  it.each([
    [{ ...text }, 5],
    [{ ...text }, 'x'.repeat(501)],
    [{ key: 'n', label: 'N', kind: 'NUMBER' as const, options: [] }, '5'],
    [{ key: 'n', label: 'N', kind: 'NUMBER' as const, options: [] }, Infinity],
    [{ key: 'd', label: 'D', kind: 'DATE' as const, options: [] }, '2026-02-30'],
    [{ key: 'd', label: 'D', kind: 'DATE' as const, options: [] }, '28/02/2026'],
    [{ key: 'c', label: 'C', kind: 'CHOICE' as const, options: ['A', 'B'] }, 'C'],
    [{ key: 'b', label: 'B', kind: 'BOOLEAN' as const, options: [] }, 'yes'],
  ])('refuses %j = %j with 400 INVALID_ATTRIBUTE_VALUE naming the attribute', (d, input) => {
    expect(code(() => normaliseValue(d, input))).toMatchObject({ status: 400, body: { code: 'INVALID_ATTRIBUTE_VALUE', attribute: d.key } });
  });
});

describe('SPEC-040 filtering and writes (US-002)', () => {
  const defs = [
    def({ key: 'open_note', sortOrder: 0, access: { MANAGER: 'EDIT', SUPERVISOR: 'EDIT', EXPERT: 'EDIT', OPERATOR: 'EDIT' } }),
    def({ key: 'cost', label: 'Cost', kind: 'NUMBER', sortOrder: 1, required: true, access: { MANAGER: 'EDIT', SUPERVISOR: 'READ', EXPERT: 'READ', OPERATOR: 'HIDDEN' } }),
    def({ key: 'retired', sortOrder: 2, archivedAt: new Date() }),
  ];
  const stored = { open_note: 'x', cost: 120, retired: 'old' };

  it('an Operator never receives a HIDDEN attribute or its value (AC-1)', () => {
    const v = visibleAttributes(defs, 'OPERATOR', stored);
    expect(v.map((a) => a.key)).toEqual(['open_note']);
    expect(JSON.stringify(v)).not.toContain('cost');
    expect(JSON.stringify(v)).not.toContain('120');
  });

  it('archived attributes are not shown to anyone', () => {
    expect(visibleAttributes(defs, 'ORG_ADMIN', stored).map((a) => a.key)).toEqual(['open_note', 'cost']);
  });

  it('a READ attribute is returned with access READ (AC-2)', () => {
    expect(visibleAttributes(defs, 'EXPERT', stored).find((a) => a.key === 'cost')).toMatchObject({ access: 'READ', value: 120 });
  });

  it('writing a READ attribute is 403 ATTRIBUTE_NOT_EDITABLE naming it (AC-2)', () => {
    expect(code(() => applyWrite(defs, 'EXPERT', stored, { cost: 5 }))).toMatchObject({ status: 403, body: { code: 'ATTRIBUTE_NOT_EDITABLE', attribute: 'cost' } });
  });

  it('a hidden and an unknown key give the SAME answer, with no label (AC-3)', () => {
    const hidden = code(() => applyWrite(defs, 'OPERATOR', stored, { cost: 5 }));
    const unknown = code(() => applyWrite(defs, 'OPERATOR', stored, { nope: 5 }));
    expect(hidden.status).toBe(400);
    expect(hidden.body.code).toBe('UNKNOWN_ATTRIBUTE');
    expect({ ...hidden.body, attribute: 'x' }).toEqual({ ...unknown.body, attribute: 'x' });
    expect(hidden.body.message).not.toContain('Cost');
  });

  it('an archived attribute cannot be written', () => {
    expect(code(() => applyWrite(defs, 'ORG_ADMIN', stored, { retired: 'y' })).body.code).toBe('UNKNOWN_ATTRIBUTE');
  });

  it('is all-or-nothing: one bad key and nothing changes (FR-ATTR-012)', () => {
    const before = { ...stored };
    expect(() => applyWrite(defs, 'SUPERVISOR', stored, { open_note: 'new', cost: 1 })).toThrow(ApiError);
    expect(stored).toEqual(before);
  });

  it('keeps values the caller did not name, including ones it cannot see (AC-5)', () => {
    const next = applyWrite(defs, 'OPERATOR', stored, { open_note: 'changed' });
    expect(next).toEqual({ open_note: 'changed', cost: 120, retired: 'old' });
  });

  it('null clears a value', () => {
    expect(applyWrite(defs, 'ORG_ADMIN', stored, { cost: null })).not.toHaveProperty('cost');
  });

  it('refuses values that are not an object', () => {
    expect(code(() => applyWrite(defs, 'ORG_ADMIN', stored, ['x'])).body.code).toBe('VALIDATION_FAILED');
  });
});

describe('SPEC-040 required on submit (US-003)', () => {
  const defs = [
    def({ key: 'wo', required: true, access: { MANAGER: 'EDIT', SUPERVISOR: 'EDIT', EXPERT: 'READ', OPERATOR: 'HIDDEN' } }),
    def({ key: 'optional', required: false, sortOrder: 1, access: { MANAGER: 'EDIT', SUPERVISOR: 'EDIT', EXPERT: 'EDIT', OPERATOR: 'EDIT' } }),
  ];

  it('a required empty attribute the caller can edit is missing', () => {
    expect(missingRequired(visibleAttributes(defs, 'SUPERVISOR', {}))).toEqual(['wo']);
    expect(missingRequired(visibleAttributes(defs, 'SUPERVISOR', { wo: 'WO-1' }))).toEqual([]);
  });

  it('it does not block a role that can only read it, and is never listed for a role that cannot see it (AC-3)', () => {
    expect(missingRequired(visibleAttributes(defs, 'EXPERT', {}))).toEqual([]);
    expect(missingRequired(visibleAttributes(defs, 'OPERATOR', {}))).toEqual([]);
  });

  it('the list flag names required keys the caller can see', () => {
    expect(missingRequiredVisible(visibleAttributes(defs, 'EXPERT', {}))).toEqual(['wo']);
    expect(missingRequiredVisible(visibleAttributes(defs, 'OPERATOR', {}))).toEqual([]);
  });
});

describe('SPEC-040 FR-ATTR-030: the General manufacturing pack matches the spec table', () => {
  // Read the spec's own table so the code and the spec cannot drift apart.
  const specPath = join(__dirname, '..', '..', '..', '..', '..', 'docs', 'specs', '040-attribute-access', 'spec.md');
  const rows = readFileSync(specPath, 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^\s*\| (PROCEDURE|ROUTINE|TASK|AUDIT|BDA) \| `/.test(l))
    .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  const letter = { E: 'EDIT', R: 'READ', H: 'HIDDEN' } as const;

  it('has the 17 starter attributes', () => {
    expect(rows).toHaveLength(17);
    expect(GENERAL_MANUFACTURING_ATTRIBUTES.attributes).toHaveLength(17);
  });

  it.each(rows.map((r) => [r[0], r[1].replace(/`/g, ''), r]))('%s %s', (_feature, key, r) => {
    const a = GENERAL_MANUFACTURING_ATTRIBUTES.attributes.find((x) => x.feature === r[0] && x.key === key);
    expect(a).toBeDefined();
    expect(a!.label).toBe(r[2]);
    const [kind, opts] = r[3].split(':').map((s: string) => s.trim());
    expect(a!.kind).toBe(kind);
    expect(a!.options ?? []).toEqual(opts ? opts.split(',').map((s: string) => s.trim()) : []);
    expect(a!.required).toBe(r[4] === 'yes');
    const [m, s, e, o] = r[5].split('/').map((x: string) => letter[x.trim() as keyof typeof letter]);
    expect(a!.access).toEqual({ MANAGER: m, SUPERVISOR: s, EXPERT: e, OPERATOR: o });
  });

  it('keys are unique per feature and valid', () => {
    const seen = new Set(GENERAL_MANUFACTURING_ATTRIBUTES.attributes.map((a) => `${a.feature}:${a.key}`));
    expect(seen.size).toBe(17);
    for (const a of GENERAL_MANUFACTURING_ATTRIBUTES.attributes) expect(a.key).toMatch(/^[a-z][a-z0-9_]{1,39}$/);
  });

  it('an unknown pack falls back to General manufacturing', () => {
    expect(attributePackFor('NOT_A_PACK').id).toBe('GENERAL_MANUFACTURING');
    expect(attributePackFor(null).id).toBe('GENERAL_MANUFACTURING');
  });

  it('no starter label contains an em dash', () => {
    for (const a of GENERAL_MANUFACTURING_ATTRIBUTES.attributes) expect(a.label).not.toContain('—');
  });
});
