import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as http from 'http';
import { AddressInfo } from 'net';
import * as request from 'supertest';
import { AppModule } from '../app.module';
import { SETTINGS, WebApiSettings } from '../config/settings';
import { CorePrisma } from '../prisma/core-prisma.service';
import { WebPrisma } from '../prisma/web-prisma.service';
import { configureApp } from '../setup';
import { fakeCorePrisma, fakeWebPrisma } from '../testing/fakes';

const SECRET = 'test-secret-at-least-16-chars';
const ORG = 'org-a';

interface Upstream {
  url: string;
  hits: { method: string; url: string; headers: http.IncomingHttpHeaders; body: string }[];
  close: () => Promise<void>;
}

/** A stand-in for api-service: echoes what it received and sets two cookies. */
async function startUpstream(): Promise<Upstream> {
  const hits: Upstream['hits'] = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      hits.push({ method: req.method ?? '', url: req.url ?? '', headers: req.headers, body });
      res.statusCode = 207;
      res.setHeader('set-cookie', ['aiq_session=abc; Path=/api; HttpOnly', 'aiq_xsrf=x1; Path=/']);
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ upstream: true, method: req.method, url: req.url, body }));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, hits, close: () => new Promise((r) => server.close(() => r())) };
}

async function buildApp(settings: Partial<WebApiSettings>, apiServiceUrl: string, core = fakeCorePrisma(), web = fakeWebPrisma()) {
  const full: WebApiSettings = { port: 0, authMode: 'dev', appEnv: 'test', jwtSecret: SECRET, apiServiceUrl, appUrl: 'http://localhost:3100', azure: null, ...settings };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(SETTINGS)
    .useValue(full)
    .overrideProvider(WebPrisma)
    .useValue(web)
    .overrideProvider(CorePrisma)
    .useValue(core)
    .compile();
  const app = moduleRef.createNestApplication({ bodyParser: false });
  configureApp(app, apiServiceUrl);
  await app.init();
  return { app, web, core };
}

const dev = (role: string, org = ORG) => ({ 'x-user-id': `u-${role}`, 'x-org-id': org, 'x-user-role': role });

describe('gateway (ADR-015 §3)', () => {
  let upstream: Upstream;
  let app: INestApplication;
  beforeAll(async () => {
    upstream = await startUpstream();
    ({ app } = await buildApp({}, upstream.url));
  });
  afterAll(async () => {
    await app.close();
    await upstream.close();
  });

  it('forwards a route it does not own unchanged: method, path, query, headers, raw body; returns status and every Set-Cookie', async () => {
    const res = await request(app.getHttpServer())
      .put('/api/v1/lookup/x?type=Procedure&q=a%20b')
      .set('cookie', 'aiq_session=s1; aiq_xsrf=t1')
      .set('x-xsrf-token', 't1')
      .set('x-user-role', 'Manager')
      .set('content-type', 'application/json')
      .send('{"raw":true,"n":1}');
    expect(res.status).toBe(207);
    expect(res.headers['set-cookie']).toEqual(['aiq_session=abc; Path=/api; HttpOnly', 'aiq_xsrf=x1; Path=/']);
    const hit = upstream.hits[upstream.hits.length - 1];
    expect(hit).toMatchObject({ method: 'PUT', url: '/api/v1/lookup/x?type=Procedure&q=a%20b', body: '{"raw":true,"n":1}' });
    expect(hit.headers.cookie).toBe('aiq_session=s1; aiq_xsrf=t1');
    expect(hit.headers['x-xsrf-token']).toBe('t1');
    expect(hit.headers['x-user-role']).toBe('Manager');
  });

  it('forwards web sign-in routes without authenticating them itself', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/web-auth/config');
    expect(res.status).toBe(207);
    expect(res.body).toMatchObject({ upstream: true, url: '/api/v1/web-auth/config' });
  });

  it.each(['/api/v1/attributes/BDA/b1', '/api/v1/org-admin/attributes', '/api/v1/web-api/health'])('does not forward its own route %s', async (path) => {
    const before = upstream.hits.length;
    await request(app.getHttpServer()).get(path).set(dev('OrgAdmin'));
    expect(upstream.hits.length).toBe(before);
  });

  it('answers 502 API_SERVICE_UNAVAILABLE when api-service is down', async () => {
    const { app: down } = await buildApp({}, 'http://127.0.0.1:1');
    const res = await request(down.getHttpServer()).get('/api/v1/users/me');
    expect(res.status).toBe(502);
    expect(res.body).toMatchObject({ code: 'API_SERVICE_UNAVAILABLE' });
    await down.close();
  });
});

describe('health', () => {
  it('is public and reports both databases, no secrets', async () => {
    const { app } = await buildApp({ authMode: 'entra' }, 'http://127.0.0.1:1');
    const res = await request(app.getHttpServer()).get('/api/v1/web-api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', web: 'ok', core: 'ok' });
    await app.close();
  });
});

describe('AuthGuard, dev mode', () => {
  let app: INestApplication;
  beforeAll(async () => {
    ({ app } = await buildApp({ authMode: 'dev' }, 'http://127.0.0.1:1', fakeCorePrisma({ orgs: [{ id: ORG, industryPack: null }], content: { bda: [{ id: 'b1', orgId: ORG, deletedAt: null }] } })));
  });
  afterAll(() => app.close());

  it('401 without the dev headers', async () => {
    expect((await request(app.getHttpServer()).get('/api/v1/attributes/BDA/b1')).status).toBe(401);
  });

  it('403 PLATFORM_ROLE_NO_TENANT_DATA for the Super Admin', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/attributes/BDA/b1').set(dev('SuperAdmin'));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('PLATFORM_ROLE_NO_TENANT_DATA');
  });

  it('403 for a Manager on the Org Admin routes (US-001 AC-5)', async () => {
    expect((await request(app.getHttpServer()).get('/api/v1/org-admin/attributes').set(dev('Manager'))).status).toBe(403);
  });

  it('an Operator over HTTP never sees a HIDDEN attribute', async () => {
    await request(app.getHttpServer()).put('/api/v1/attributes/BDA/b1').set(dev('OrgAdmin')).send({ values: { estimated_cost: 42 } }).expect(200);
    const res = await request(app.getHttpServer()).get('/api/v1/attributes/BDA/b1').set(dev('Operator'));
    expect(res.status).toBe(200);
    expect(res.text).not.toContain('estimated_cost');
    expect(res.text).not.toContain('42');
  });

  it('the Org Admin sees the seeded BDA attributes with their access matrix', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/org-admin/attributes?feature=BDA').set(dev('OrgAdmin'));
    expect(res.status).toBe(200);
    expect(res.body.map((d: { key: string }) => d.key)).toEqual(['downtime_minutes', 'root_cause_area', 'production_loss_units', 'estimated_cost']);
    expect(res.body[3].access).toEqual({ MANAGER: 'EDIT', SUPERVISOR: 'READ', EXPERT: 'READ', OPERATOR: 'HIDDEN' });
  });
});

describe('AuthGuard, entra mode (aiq_session cookie)', () => {
  const jwt = new JwtService({ secret: SECRET });
  const future = new Date(Date.now() + 3_600_000);
  const core = fakeCorePrisma({
    orgs: [{ id: ORG, industryPack: null }],
    content: { bda: [{ id: 'b1', orgId: ORG, deletedAt: null }] },
    sessions: [
      { id: 'sess-ok', userId: 'u1', revokedAt: null, onlineExpiresAt: future },
      { id: 'sess-revoked', userId: 'u1', revokedAt: new Date(), onlineExpiresAt: future },
      { id: 'sess-expired', userId: 'u1', revokedAt: null, onlineExpiresAt: new Date(Date.now() - 1000) },
      { id: 'sess-susp', userId: 'u2', revokedAt: null, onlineExpiresAt: future },
      { id: 'sess-sa', userId: 'u3', revokedAt: null, onlineExpiresAt: future },
    ],
    users: [
      { id: 'u1', orgId: ORG, status: 'ACTIVE', securityStamp: 'stamp-1', roleAssignments: [{ role: 'OPERATOR', scopeType: 'LINE' }, { role: 'MANAGER', scopeType: 'ORG' }] },
      { id: 'u2', orgId: ORG, status: 'SUSPENDED', securityStamp: 'stamp-2', roleAssignments: [{ role: 'MANAGER', scopeType: 'ORG' }] },
      { id: 'u3', orgId: 'platform', status: 'ACTIVE', securityStamp: 'stamp-3', roleAssignments: [{ role: 'SUPER_ADMIN', scopeType: 'ORG' }] },
    ],
  });
  const token = (sub: string, jti: string, securityStamp: string) => jwt.sign({ sub, jti, securityStamp });
  let app: INestApplication;
  beforeAll(async () => {
    ({ app } = await buildApp({ authMode: 'entra' }, 'http://127.0.0.1:1', core));
  });
  afterAll(() => app.close());

  const get = (cookie?: string, extra: Record<string, string> = {}) => {
    const r = request(app.getHttpServer()).get('/api/v1/attributes/BDA/b1');
    if (cookie) r.set('cookie', cookie);
    for (const [k, v] of Object.entries(extra)) r.set(k, v);
    return r;
  };

  it('a live session works, with the role of the first assignment by scope (ORG before LINE)', async () => {
    const res = await get(`aiq_session=${token('u1', 'sess-ok', 'stamp-1')}`);
    expect(res.status).toBe(200);
    // Manager (ORG scope) sees estimated_cost; an Operator would not.
    expect(res.text).toContain('estimated_cost');
  });

  it.each([
    ['no cookie', undefined, 401, 'INVALID_TOKEN'],
    ['a bad signature', `aiq_session=${new JwtService({ secret: 'another-secret-xxxxxx' }).sign({ sub: 'u1', jti: 'sess-ok', securityStamp: 'stamp-1' })}`, 401, 'INVALID_TOKEN'],
    ['a revoked session', `aiq_session=${token('u1', 'sess-revoked', 'stamp-1')}`, 401, 'SESSION_REVOKED'],
    ['an expired session', `aiq_session=${token('u1', 'sess-expired', 'stamp-1')}`, 401, 'SESSION_REVOKED'],
    ['a changed security stamp', `aiq_session=${token('u1', 'sess-ok', 'old-stamp')}`, 401, 'SESSION_REVOKED'],
    ['a session of another user', `aiq_session=${token('u2', 'sess-ok', 'stamp-2')}`, 401, 'SESSION_REVOKED'],
    ['a suspended user', `aiq_session=${token('u2', 'sess-susp', 'stamp-2')}`, 403, 'USER_NOT_ACTIVE'],
    ['a Super Admin', `aiq_session=${token('u3', 'sess-sa', 'stamp-3')}`, 403, 'PLATFORM_ROLE_NO_TENANT_DATA'],
  ])('refuses %s', async (_label, cookie, status, code) => {
    const res = await get(cookie);
    expect(res.status).toBe(status);
    expect(res.body.code).toBe(code);
  });

  it('ignores a bearer token: web-api serves the portal only', async () => {
    const res = await get(undefined, { authorization: `Bearer ${token('u1', 'sess-ok', 'stamp-1')}` });
    expect(res.status).toBe(401);
  });

  it('ignores dev headers in entra mode', async () => {
    expect((await get(undefined, dev('OrgAdmin'))).status).toBe(401);
  });

  it('CSRF: a change needs X-XSRF-TOKEN equal to the aiq_xsrf cookie', async () => {
    const session = `aiq_session=${token('u1', 'sess-ok', 'stamp-1')}`;
    const put = (cookie: string, xsrf?: string) => {
      const r = request(app.getHttpServer()).put('/api/v1/attributes/BDA/b1').set('cookie', cookie).send({ values: { downtime_minutes: 3 } });
      if (xsrf) r.set('x-xsrf-token', xsrf);
      return r;
    };
    expect((await put(session)).body.code).toBe('CSRF_FAILED');
    expect((await put(`${session}; aiq_xsrf=good`, 'bad')).body.code).toBe('CSRF_FAILED');
    const ok = await put(`${session}; aiq_xsrf=good`, 'good');
    expect(ok.status).toBe(200);
  });
});
