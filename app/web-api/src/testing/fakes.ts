// In-memory doubles for the two Prisma clients, enough for web-api's queries. Tests only.

import { randomUUID } from 'crypto';

type Row = Record<string, any>;

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && 'in' in v) return (v.in as unknown[]).includes(row[k]);
    if (v === null) return row[k] === null || row[k] === undefined;
    return row[k] === v;
  });
}

export function fakeWebPrisma() {
  const defs: Row[] = [];
  const values: Row[] = [];
  const seeds: Row[] = [];
  const now = () => new Date();
  const uniqueDefWhere = (where: Row) => (where.orgId_feature_key ? where.orgId_feature_key : where);
  const uniqueValWhere = (where: Row) => (where.orgId_feature_contentId ? where.orgId_feature_contentId : where);

  const attributeDef = {
    findMany: jest.fn(async ({ where }: Row = {}) => defs.filter((d) => matches(d, where)).map((d) => ({ ...d }))),
    findUnique: jest.fn(async ({ where }: Row) => {
      const d = defs.find((x) => matches(x, uniqueDefWhere(where)));
      return d ? { ...d } : null;
    }),
    findFirst: jest.fn(async ({ where, orderBy }: Row) => {
      let list = defs.filter((d) => matches(d, where));
      if (orderBy?.sortOrder === 'desc') list = [...list].sort((a, b) => b.sortOrder - a.sortOrder);
      return list[0] ? { ...list[0] } : null;
    }),
    count: jest.fn(async ({ where }: Row) => defs.filter((d) => matches(d, where)).length),
    create: jest.fn(async ({ data }: Row) => {
      if (defs.some((d) => d.orgId === data.orgId && d.feature === data.feature && d.key === data.key)) {
        const { Prisma } = jest.requireActual('@prisma/client');
        throw new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: 'test' });
      }
      const row = { id: randomUUID(), options: [], helpText: null, required: false, source: 'ORG', archivedAt: null, createdAt: now(), updatedAt: now(), updatedBy: null, ...data };
      defs.push(row);
      return { ...row };
    }),
    createMany: jest.fn(async ({ data, skipDuplicates }: Row) => {
      let count = 0;
      for (const d of data as Row[]) {
        const dup = defs.some((x) => x.orgId === d.orgId && x.feature === d.feature && x.key === d.key);
        if (dup) {
          if (skipDuplicates) continue;
          throw new Error('duplicate');
        }
        defs.push({ id: randomUUID(), helpText: null, archivedAt: null, createdAt: now(), updatedAt: now(), updatedBy: null, ...d });
        count++;
      }
      return { count };
    }),
    update: jest.fn(async ({ where, data }: Row) => {
      const d = defs.find((x) => x.id === where.id);
      if (!d) throw new Error('not found');
      Object.assign(d, data, { updatedAt: now() });
      return { ...d };
    }),
  };

  const attributeValues = {
    findUnique: jest.fn(async ({ where }: Row) => {
      const v = values.find((x) => matches(x, uniqueValWhere(where)));
      return v ? { ...v } : null;
    }),
    findMany: jest.fn(async ({ where }: Row) => values.filter((v) => matches(v, where)).map((v) => ({ ...v }))),
    upsert: jest.fn(async ({ where, create, update }: Row) => {
      const v = values.find((x) => matches(x, uniqueValWhere(where)));
      if (v) {
        Object.assign(v, update, { updatedAt: now() });
        return { ...v };
      }
      const row = { id: randomUUID(), createdAt: now(), updatedAt: now(), ...create };
      values.push(row);
      return { ...row };
    }),
  };

  const orgAttributeSeed = {
    findUnique: jest.fn(async ({ where }: Row) => seeds.find((s) => s.orgId === where.orgId) ?? null),
    upsert: jest.fn(async ({ where, create, update }: Row) => {
      const s = seeds.find((x) => x.orgId === where.orgId);
      if (s) return Object.assign(s, update);
      const row = { seededAt: now(), ...create };
      seeds.push(row);
      return row;
    }),
  };

  return {
    defs,
    values,
    seeds,
    attributeDef,
    attributeValues,
    orgAttributeSeed,
    $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    $queryRawUnsafe: jest.fn(async () => [{ '?column?': 1 }]),
  };
}

export function fakeCorePrisma(seed: { orgs?: Row[]; content?: Partial<Record<string, Row[]>>; sessions?: Row[]; users?: Row[] } = {}) {
  const orgs = seed.orgs ?? [];
  const content = seed.content ?? {};
  const sessions = seed.sessions ?? [];
  const users = seed.users ?? [];
  const table = (name: string) => ({
    findMany: jest.fn(async ({ where, select }: Row) =>
      (content[name] ?? []).filter((r) => matches(r, where)).map((r) => (select ? { id: r.id } : { ...r })),
    ),
  });
  return {
    organization: { findUnique: jest.fn(async ({ where }: Row) => orgs.find((o) => o.id === where.id) ?? null) },
    session: { findUnique: jest.fn(async ({ where }: Row) => sessions.find((s) => s.id === where.id) ?? null) },
    user: {
      findUnique: jest.fn(async ({ where }: Row) => {
        const u = users.find((x) => x.id === where.id);
        if (!u) return null;
        // PostgreSQL orders an enum by its declared order: ORG, SITE, LINE, ASSET.
        const rank = (s: unknown) => ['ORG', 'SITE', 'LINE', 'ASSET'].indexOf(String(s));
        return { ...u, roleAssignments: [...(u.roleAssignments ?? [])].sort((a: Row, b: Row) => rank(a.scopeType) - rank(b.scopeType)).slice(0, 1) };
      }),
    },
    procedure: table('procedure'),
    routine: table('routine'),
    inspection: table('inspection'),
    activity: table('activity'),
    audit: table('audit'),
    bda: table('bda'),
    $queryRaw: jest.fn(async () => []),
    $queryRawUnsafe: jest.fn(async () => [{ '?column?': 1 }]),
    $executeRaw: jest.fn(async () => 0),
  };
}
