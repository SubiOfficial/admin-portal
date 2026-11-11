# ADR-015: The web portal gets its own backend, web-api, deployed separately from the mobile api-service

| Field | Value |
|---|---|
| **ID** | ADR-015 |
| **Status** | Accepted (Product Owner, 2026-11-11) |
| **Date** | 2026-11-11 |
| **Deciders** | Product Owner; Architect to confirm |
| **Supersedes** | ADR-013's revision of 2026-11-05 (api-service moves to `AIQMate_Web`) |
| **Relates to** | [ADR-011](./ADR-011-web-portal-stack.md), [ADR-012](./ADR-012-dedicated-tenancy-and-customer-identity.md), [ADR-013](./ADR-013-repo-workspace.md), [ADR-014](./ADR-014-tenant-metadata-layer.md), SPEC-036, SPEC-038, SPEC-039, **SPEC-040** |
| **Work items** | Feature AB#2291 (AB#2292 to AB#2298); attributes Feature AB#2299 |

---

## Context

The web portal's backend features (web sign-in, the Super Admin platform pages, Org Admin monitoring,
tenant metadata) were built inside the mobile app's api-service (PRs 1537, 1542). Every web change
therefore ships with, and can break, the phone's backend: PR 1537 briefly refused a Super Admin on the
phone. The Product Owner decided on 2026-11-11 that **web and mobile deploy separately**, each with
its own backend, while a customer's web and phone users keep working on the same procedures,
routines, tasks, audits and BDAs.

## Options considered

| Option | Summary | Verdict |
|---|---|---|
| **A. Own app, shared database, own schema** | web-api is its own app; it owns the `web` schema in each customer's database, reads the mobile tables read-only, and writes shared content through api-service | **Chosen** |
| B. Own app, own database | web-api keeps a synced copy of the core data | Rejected: sync jobs, delay and conflicts for no gain |
| C. One codebase, two deployments | api-service deployed twice with different modules on | Rejected: one release and one set of migrations for both platforms |

## Decision

1. **web-api is a separate NestJS app** in the `AIQMate_Web` repository (`app/web-api`), with its own
   pipeline, image, deployment, scaling and release. The mobile api-service stays in `AIQMate`
   (`app/api-service`). Deploying one never redeploys the other.
2. **Data.** In each customer's PostgreSQL (one deployment per customer, ADR-012):
   - web-api **owns the `web` schema**: attribute definitions and values (SPEC-040), and, once moved,
     the SPEC-038/039 tables. Only web-api's migrations touch it.
   - web-api **reads the mobile tables read-only** (users, role assignments, sessions,
     organizations, procedures, routines, inspections, activities, audits, BDAs) for sign-in checks,
     lists and metrics, through a separate read-only Prisma client that is never migrated. In
     production that client connects with a `SELECT`-only database role.
   - **Every change to shared content goes through api-service's API**, carrying the user's session
     token, so business rules (asset rule, approvals, naming, categories) stay in one place.
   - api-service never reads the `web` schema. The phone cannot be affected by web data.
3. **The portal talks only to web-api** (`/api` on the portal's own host, same origin, as ADR-011).
   During the move web-api **forwards** every route it does not own yet to api-service unchanged
   (strangler pattern), so the portal keeps working while modules move one at a time.
4. **Sign-in and sessions stay shared.** web-api signs a person in with Microsoft (code flow + PKCE)
   and gets the AiQMate session from api-service's existing `POST /auth/token-exchange`, so
   invitations, status, seats and the **3-session limit stay one rule for web and phone**, and an Org
   Admin's suspend or offboard ends web and phone sessions together. web-api verifies the session
   token itself (same signing secret, from Key Vault) and checks the session row, user status and
   security stamp read-only, exactly as api-service does. api-service gains one additive route,
   `POST /auth/sign-out` (revoke the caller's own session), for web sign-out.
5. **Roles and rules.** web-api reads a user's role the same way as api-service (first role
   assignment by scope). The Super Admin platform rule (ADR-012 §7) is enforced by web-api on its own
   routes; it is a web rule by construction.
6. **What moves, in order** (each a separate PR, the phone unaffected at every step):

   | Phase | Change | Work item |
   |---|---|---|
   | 1 | web-api app, `web` schema, read-only core client, session check, forwarding; **SPEC-040 attributes** built in web-api | AB#2292, AB#2293, AB#2300-2304 |
   | 2 | Web sign-in moves to web-api; api-service adds `POST /auth/sign-out` | AB#2294 |
   | 3 | Platform, org-admin and tenant-metadata move to web-api; their tables move to `web` with a data migration | AB#2295 |
   | 4 | api-service loses the web modules and tables (after web-api is live in Dev and Stage) | AB#2296 |
   | - | web-api pipeline and hosting | AB#2298 (with Feature AB#2207) |

7. **Repository.** `AIQMate_Web` holds `app/web` and `app/web-api` only. The api-service copy imported
   on 2026-11-05 (ADR-013 revision) is removed before it reaches `develop` (AB#2297); the cut-over in
   AB#2206 is cancelled. Specs and ADRs stay in `AIQMate`; `AIQMate_Web/docs` holds copies.

## Consequences

**Positive**: web and phone release, scale and fail independently; web changes cannot break the phone;
web-owned data is isolated in its own schema; sign-in rules and content rules each stay in one place.

**Negative / accepted**: one more app to run per customer; web-api depends on api-service being up
for sign-in and content writes; the read-only client must follow api-service's schema (a column
web-api reads cannot be dropped without a web-api release first); the session signing secret is
shared by both apps until sign-in fully moves (rotation must update both).

## Open items

| ID | Question |
|---|---|
| O-15-1 | Hosting: same host with `/api` routed to web-api (Front Door, Static Web Apps linked backend or App Service), AB#2208. |
| O-15-2 | When the shared signing secret is replaced by an asymmetric key (NFR-001), web-api verifies with the public key only. |
