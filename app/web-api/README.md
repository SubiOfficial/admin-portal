# web-api

The AiQMate web portal's own backend (NestJS), deployed separately from the mobile app's api-service.
Decision: [ADR-015](../../docs/architecture/ADR-015-independent-web-api.md). First feature:
[SPEC-040](../../docs/specs/040-attribute-access/spec.md), industry attributes with Hidden / Read / Edit
access per role.

## How it fits

| | |
|---|---|
| **Its own data** | The `web` schema in each customer's PostgreSQL (`prisma/schema.prisma`, migrated only by web-api). |
| **Mobile tables** | Read-only (`prisma/core.prisma`, never migrated): users, role assignments, sessions, organizations, procedures, routines, inspections, activities, audits, BDAs. Production connects with a `SELECT`-only role. |
| **Everything else** | Every `/api/v1` route web-api does not own is forwarded **unchanged** to api-service (`src/gateway/gateway.ts`, strangler pattern), so the portal talks only to web-api while modules move over. |
| **Sign-in** | Still api-service's (token exchange, 3-session limit shared with the phone). web-api verifies the `aiq_session` cookie with the shared secret and checks the session, user status, security stamp and role read-only, as api-service does. |

## Routes it owns (under `/api/v1`)

| Route | Roles |
|---|---|
| `GET /web-api/health` | public |
| `GET, POST /org-admin/attributes`, `PUT, DELETE /org-admin/attributes/:id`, `POST /org-admin/attributes/:id/restore` | Org Admin |
| `GET, PUT /attributes/:feature/:contentId`, `POST /attributes/:feature/:contentId/check`, `POST /attributes/:feature/missing` | Org Admin, Manager, Supervisor, Expert, Operator |

A Super Admin gets `403 PLATFORM_ROLE_NO_TENANT_DATA` on every owned route (ADR-012 §7).

## Run locally

1. api-service from the `AIQMate` repository on http://localhost:3000.
2. Here:

   ```bash
   cp .env.example .env        # fill in the database URL and the same JWT_SECRET as api-service
   npm install
   npm run prisma:generate     # both clients: web (default) and core (read-only)
   npm run migrate:deploy      # the web schema only
   npm run start:dev           # http://localhost:3100
   ```

3. Point the portal's dev proxy (`app/web/vite.config.ts`) at http://localhost:3100.

## Settings

| Variable | Meaning |
|---|---|
| `PORT` | 3100 |
| `AUTH_MODE` | `dev` (x-user-id / x-org-id / x-user-role headers; refused outside `APP_ENV` local, dev or test) or `entra` (the `aiq_session` cookie) |
| `APP_ENV` | local, dev, test, stage, production |
| `JWT_SECRET` | The same secret as api-service's (Key Vault). Required with `entra`. |
| `DATABASE_URL_WEB` | `...?schema=web` |
| `DATABASE_URL_CORE` | `...?schema=public`, read-only role in production |
| `API_SERVICE_URL` | Where forwarded routes go |

## Scripts

`npm run build` (generates both clients, then compiles), `npm test`, `npm run lint`, `npm run typecheck`,
`npm run migrate:deploy`.
