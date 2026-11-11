import { ApiError } from '../../common/api-error';
import { AuthContext } from '../../auth/auth-context';
import { fakeCorePrisma, fakeWebPrisma } from '../../testing/fakes';
import { AttributeDefinitionsService } from '../attribute-definitions.service';
import { AttributeSeeder } from '../attribute-seeder.service';
import { ContentLookup } from '../content-lookup.service';
import { ItemAttributesService } from '../item-attributes.service';
import { GENERAL_MANUFACTURING_ATTRIBUTES } from '../packs/general-manufacturing.attributes';

const ORG = 'org-a';
const OTHER = 'org-b';

function setup() {
  const web = fakeWebPrisma();
  const core = fakeCorePrisma({
    orgs: [{ id: ORG, industryPack: null }, { id: OTHER, industryPack: 'GENERAL_MANUFACTURING' }],
    content: {
      procedure: [{ id: 'p1', orgId: ORG }, { id: 'p-other', orgId: OTHER }],
      routine: [{ id: 'r1', orgId: ORG, deletedAt: null }, { id: 'r-gone', orgId: ORG, deletedAt: new Date() }],
      activity: [{ id: 't1', orgId: ORG }],
      audit: [{ id: 'a1', orgId: ORG }],
      bda: [{ id: 'b1', orgId: ORG, deletedAt: null }],
    },
  });
  const seeder = new AttributeSeeder(web as any, core as any);
  const content = new ContentLookup(core as any);
  return {
    web,
    core,
    defs: new AttributeDefinitionsService(web as any, seeder),
    items: new ItemAttributesService(web as any, seeder, content),
    seeder,
  };
}

const as = (role: AuthContext['role'], orgId = ORG): AuthContext => ({ userId: `u-${role}`, orgId, role });

async function err(p: Promise<unknown>): Promise<{ status: number; body: any }> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ApiError) return { status: e.getStatus(), body: e.getResponse() };
    throw e;
  }
  throw new Error('expected an ApiError');
}

describe('AttributeSeeder (US-004, FR-ATTR-031)', () => {
  it('seeds the 17 General manufacturing attributes once, for an org with no pack set', async () => {
    const s = setup();
    await s.seeder.ensureSeeded(ORG);
    await s.seeder.ensureSeeded(ORG);
    expect(s.web.defs.filter((d) => d.orgId === ORG)).toHaveLength(17);
    expect(s.web.defs.every((d) => d.source === 'PACK')).toBe(true);
    expect(s.web.seeds).toEqual([expect.objectContaining({ orgId: ORG, packId: 'GENERAL_MANUFACTURING', packVersion: 1 })]);
  });

  it('never overwrites or duplicates an attribute the org already has, active or archived (AC-2)', async () => {
    const s = setup();
    // The org already has its own `estimated_cost` (archived) before the pack is ever seeded.
    s.web.defs.push({ id: 'own', orgId: ORG, feature: 'BDA', key: 'estimated_cost', label: 'Our cost', kind: 'TEXT', options: [], helpText: null, required: false, sortOrder: 0, access: {}, source: 'ORG', archivedAt: new Date() });
    await s.seeder.ensureSeeded(ORG);
    // A second process, or a new pack version, seeds again.
    s.web.seeds.length = 0;
    await new AttributeSeeder(s.web as any, s.core as any).ensureSeeded(ORG);
    const cost = s.web.defs.filter((d) => d.orgId === ORG && d.feature === 'BDA' && d.key === 'estimated_cost');
    expect(cost).toHaveLength(1);
    expect(cost[0]).toMatchObject({ label: 'Our cost', kind: 'TEXT', source: 'ORG' });
    expect(s.web.defs.filter((d) => d.orgId === ORG)).toHaveLength(17);
  });

  it('seeds again only when the pack version rises', async () => {
    const s = setup();
    await s.seeder.ensureSeeded(ORG);
    const calls = s.web.attributeDef.createMany.mock.calls.length;
    await new AttributeSeeder(s.web as any, s.core as any).ensureSeeded(ORG);
    expect(s.web.attributeDef.createMany.mock.calls.length).toBe(calls);
    expect(GENERAL_MANUFACTURING_ATTRIBUTES.version).toBe(1);
  });
});

describe('AttributeDefinitionsService (US-001)', () => {
  it('creates with default access and puts it last', async () => {
    const s = setup();
    const d = await s.defs.create(ORG, 'oa', { feature: 'AUDIT', key: 'site_code', label: 'Site code', kind: 'TEXT' });
    expect(d.access).toEqual({ MANAGER: 'EDIT', SUPERVISOR: 'EDIT', EXPERT: 'READ', OPERATOR: 'READ' });
    const audit = await s.defs.list(ORG, 'AUDIT');
    expect(audit[audit.length - 1].key).toBe('site_code');
  });

  it('409 ATTRIBUTE_KEY_EXISTS for a key in use, archived included', async () => {
    const s = setup();
    const d = await s.defs.create(ORG, 'oa', { feature: 'TASK', key: 'shift', label: 'Shift', kind: 'TEXT' });
    await s.defs.archive(ORG, 'oa', d.id);
    expect(await err(s.defs.create(ORG, 'oa', { feature: 'TASK', key: 'shift', label: 'Shift', kind: 'TEXT' }))).toMatchObject({ status: 409, body: { code: 'ATTRIBUTE_KEY_EXISTS' } });
  });

  it('409 ATTRIBUTE_LIMIT_REACHED at 25 active, on create and on restore (AC-4)', async () => {
    const s = setup();
    await s.seeder.ensureSeeded(ORG);
    const already = s.web.defs.filter((d) => d.feature === 'INSPECTION').length;
    const created = [];
    for (let i = already; i < 25; i++) created.push(await s.defs.create(ORG, 'oa', { feature: 'INSPECTION', key: `f_${i}`, label: `F ${i}`, kind: 'TEXT' }));
    expect(await err(s.defs.create(ORG, 'oa', { feature: 'INSPECTION', key: 'one_more', label: 'One more', kind: 'TEXT' }))).toMatchObject({ status: 409, body: { code: 'ATTRIBUTE_LIMIT_REACHED' } });
    await s.defs.archive(ORG, 'oa', created[0].id);
    await s.defs.create(ORG, 'oa', { feature: 'INSPECTION', key: 'replacement', label: 'Replacement', kind: 'TEXT' });
    expect(await err(s.defs.restore(ORG, 'oa', created[0].id))).toMatchObject({ status: 409, body: { code: 'ATTRIBUTE_LIMIT_REACHED' } });
  });

  it('refuses setting the Org Admin row (AC-3) and changing key or kind', async () => {
    const s = setup();
    expect((await err(s.defs.create(ORG, 'oa', { feature: 'BDA', key: 'x_y', label: 'X', kind: 'TEXT', access: { ORG_ADMIN: 'READ' } }))).body.code).toBe('INVALID_ACCESS');
    const d = await s.defs.create(ORG, 'oa', { feature: 'BDA', key: 'x_y', label: 'X', kind: 'TEXT' });
    expect((await err(s.defs.update(ORG, 'oa', d.id, { key: 'z_z' }))).body.code).toBe('ATTRIBUTE_KEY_IMMUTABLE');
    expect((await err(s.defs.update(ORG, 'oa', d.id, { kind: 'NUMBER' }))).body.code).toBe('ATTRIBUTE_KIND_IMMUTABLE');
    const u = await s.defs.update(ORG, 'oa', d.id, { key: 'x_y', kind: 'TEXT', label: 'X2', access: { OPERATOR: 'HIDDEN' }, required: true });
    expect(u).toMatchObject({ label: 'X2', required: true, access: { MANAGER: 'EDIT', SUPERVISOR: 'EDIT', EXPERT: 'READ', OPERATOR: 'HIDDEN' } });
  });

  it('another org cannot see or change the attribute (404)', async () => {
    const s = setup();
    const d = await s.defs.create(ORG, 'oa', { feature: 'BDA', key: 'x_y', label: 'X', kind: 'TEXT' });
    expect(await err(s.defs.update(OTHER, 'oa2', d.id, { label: 'Y' }))).toMatchObject({ status: 404, body: { code: 'ATTRIBUTE_NOT_FOUND' } });
    expect((await s.defs.list(OTHER, 'BDA')).some((x) => x.key === 'x_y')).toBe(false);
  });
});

describe('ItemAttributesService (US-002, US-003)', () => {
  it('404 CONTENT_NOT_FOUND for an item of another org, an unknown id, or a soft-deleted routine', async () => {
    const s = setup();
    expect((await err(s.items.get(as('MANAGER'), 'PROCEDURE', 'p-other'))).body.code).toBe('CONTENT_NOT_FOUND');
    expect((await err(s.items.get(as('MANAGER'), 'PROCEDURE', 'nope'))).body.code).toBe('CONTENT_NOT_FOUND');
    expect((await err(s.items.get(as('MANAGER'), 'ROUTINE', 'r-gone'))).body.code).toBe('CONTENT_NOT_FOUND');
  });

  it('400 UNKNOWN_FEATURE for a feature without attributes', async () => {
    const s = setup();
    expect((await err(s.items.get(as('MANAGER'), 'FLIX', 'x'))).body.code).toBe('UNKNOWN_FEATURE');
  });

  it('an Operator never sees BDA estimated_cost (HIDDEN in the pack), in values or missing lists', async () => {
    const s = setup();
    await s.items.put(as('ORG_ADMIN'), 'BDA', 'b1', { values: { estimated_cost: 900, downtime_minutes: 30 } });
    const op = await s.items.get(as('OPERATOR'), 'BDA', 'b1');
    const text = JSON.stringify(op);
    expect(text).not.toContain('estimated_cost');
    expect(text).not.toContain('production_loss_units');
    expect(text).not.toContain('900');
    expect(op.attributes.map((a) => a.key)).toEqual(['downtime_minutes', 'root_cause_area']);
    const missing = await s.items.missing(as('OPERATOR'), 'BDA', { ids: ['b1'] });
    expect(JSON.stringify(missing)).not.toContain('estimated_cost');
  });

  it('a hidden key in a write gets the same 400 as an unknown key, and nothing is stored', async () => {
    const s = setup();
    const e = await err(s.items.put(as('OPERATOR'), 'BDA', 'b1', { values: { downtime_minutes: 5, estimated_cost: 1 } }));
    expect(e).toMatchObject({ status: 400, body: { code: 'UNKNOWN_ATTRIBUTE', attribute: 'estimated_cost' } });
    expect(s.web.values).toHaveLength(0);
  });

  it('Expert cannot write a READ attribute: 403 naming it', async () => {
    const s = setup();
    expect(await err(s.items.put(as('EXPERT'), 'TASK', 't1', { values: { work_order_number: 'WO-1' } }))).toMatchObject({
      status: 403,
      body: { code: 'ATTRIBUTE_NOT_EDITABLE', attribute: 'work_order_number' },
    });
  });

  it('an Operator write keeps the values it cannot see (AC-5)', async () => {
    const s = setup();
    await s.items.put(as('MANAGER'), 'TASK', 't1', { values: { cost_center: 'CC-9' } });
    await s.items.put(as('OPERATOR'), 'TASK', 't1', { values: { work_order_number: 'WO-7' } });
    expect(s.web.values[0].values).toEqual({ cost_center: 'CC-9', work_order_number: 'WO-7' });
  });

  it('a draft saves with a required attribute empty; check reports it; filling it clears it (US-003)', async () => {
    const s = setup();
    const saved = await s.items.put(as('SUPERVISOR'), 'AUDIT', 'a1', { values: { external_auditor: true } });
    expect(saved.missingRequired).toEqual(['audit_scope']);
    expect(await s.items.check(as('SUPERVISOR'), 'AUDIT', 'a1')).toEqual({ ok: false, missingRequired: ['audit_scope'] });
    await s.items.put(as('SUPERVISOR'), 'AUDIT', 'a1', { values: { audit_scope: '5S' } });
    expect(await s.items.check(as('SUPERVISOR'), 'AUDIT', 'a1')).toEqual({ ok: true, missingRequired: [] });
  });

  it('a required attribute the caller can only read does not block its submit (AC-3)', async () => {
    const s = setup();
    expect(await s.items.check(as('EXPERT'), 'AUDIT', 'a1')).toEqual({ ok: true, missingRequired: [] });
  });

  it('missing: only existing ids with something missing; 1 to 100 ids', async () => {
    const s = setup();
    await s.items.put(as('MANAGER'), 'PROCEDURE', 'p1', { values: { revision: 'B' } });
    expect(await s.items.missing(as('MANAGER'), 'PROCEDURE', { ids: ['p1', 'nope', 'p-other'] })).toEqual({ items: { p1: ['document_number'] } });
    expect((await err(s.items.missing(as('MANAGER'), 'PROCEDURE', { ids: [] }))).body.code).toBe('VALIDATION_FAILED');
    expect((await err(s.items.missing(as('MANAGER'), 'PROCEDURE', { ids: Array.from({ length: 101 }, (_, i) => `x${i}`) }))).body.code).toBe('VALIDATION_FAILED');
  });
});
