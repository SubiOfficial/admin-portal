# Feature Specification: Industry attributes with role-based access (SPEC-040)

**Feature Branch**: `agent/backend-developer-2300-web-api-attributes` (AIQMate_Web)
**Created**: 2026-11-11
**Status**: Draft, for review
**ADO Work Item**: Feature AB#2299 (AB#2300 to AB#2304)
**Diagrams**: [`design.drawio`](design.drawio) — Flow · API Interaction · DB Schema · Cache · Wireframe *(to be drawn after clarification)*
**Depends on**: ADR-015 (web-api), ADR-014 / SPEC-039 (industry packs, module registry), SPEC-036 (portal), SPEC-007 (tasks), SPEC-009/010/029 (procedures, routines, inspections), SPEC-012 (audits), SPEC-013 (BDA)
**Supersedes**: SPEC-039 custom fields (FR-MD-008 to FR-MD-012). Their definitions and values move into SPEC-040 attributes in ADR-015 phase 3 (AB#2295).

---

## Why this spec exists

Each industry records its own details on the same work: a food plant records allergen and CCP number
on a procedure, a utility records a permit number on a task. Some details are for everyone, some only
for supervisors and managers (cost, downtime value). This spec makes those details **configurable
attributes per feature, seeded by the industry pack**, with **who may see and who may change each
one set per role**.

Decided by the Product Owner on 2026-11-11: a **Hidden / Read / Edit** access per role for every
attribute; required attributes are enforced **on submit or publish**, never on a draft save; the
**General manufacturing** pack carries starter attributes; attributes live in **web-api** (ADR-015),
so the mobile app and the mobile api-service are not affected in this release.

## Terms

| Term | Meaning |
|---|---|
| **Feature** (module) | `PROCEDURE`, `ROUTINE`, `INSPECTION`, `TASK` (activity), `AUDIT`, `BDA`. Keys from the SPEC-039 module registry. |
| **Attribute** | A configured extra detail on a feature: key, label, kind, options, help text, required, order, access |
| **Access** | Per role: `HIDDEN` (never sent to that role), `READ` (sent, not changeable), `EDIT` |
| **Submit point** | The step where a required attribute is checked (FR-ATTR-020) |

## User Scenarios & Testing

### US-001 The Org Admin configures attributes and their access (Priority: P1)

**Acceptance Criteria**
1. **Given** an Org Admin on Configuration, **When** they add an attribute to a feature with a key,
   label, kind and access per role, **Then** it is created and listed last in that feature.
2. **Given** a new attribute with no access given, **Then** its access is Manager `EDIT`, Supervisor
   `EDIT`, Expert `READ`, Operator `READ`.
3. **Given** the Org Admin row of the access matrix, **Then** it is always `EDIT` and cannot be
   changed; a request that sets it answers `400 INVALID_ACCESS`.
4. **Given** 25 active attributes in a feature, **When** another is added or restored, **Then**
   `409 ATTRIBUTE_LIMIT_REACHED`.
5. **Given** a Manager, Supervisor, Expert or Operator, **When** they call `/org-admin/attributes*`,
   **Then** `403`. **Given** a Super Admin, **Then** `403 PLATFORM_ROLE_NO_TENANT_DATA`.

### US-002 Each role sees and changes only what its access allows (Priority: P1)

**Acceptance Criteria**
1. **Given** an attribute `HIDDEN` for Operators, **When** an Operator reads an item's attributes,
   **Then** neither the attribute nor its value is in the response.
2. **Given** an attribute `READ` for Experts, **When** an Expert reads it, **Then** the value and
   `access: "READ"` are returned; **When** the Expert writes it, **Then** `403 ATTRIBUTE_NOT_EDITABLE`
   naming the attribute, and nothing is stored.
3. **Given** a write that names an attribute the caller cannot see (or that does not exist), **Then**
   `400 UNKNOWN_ATTRIBUTE` (the same answer for both, so hidden attributes are not revealed).
4. **Given** an item of another organisation, or an unknown id, **Then** `404 CONTENT_NOT_FOUND`.
5. **Given** a write that changes some attributes, **Then** values the caller cannot see or edit are
   kept unchanged.

### US-003 Required attributes are enforced on submit or publish (Priority: P1)

**Acceptance Criteria**
1. **Given** a required attribute left empty, **When** the item is saved as a draft (any attribute
   write), **Then** it is stored.
2. **Given** the same item, **When** the portal asks to submit or publish it, **Then** web-api answers
   `409 REQUIRED_ATTRIBUTES_MISSING` with the missing keys the caller can edit, and the transition is
   not sent to api-service.
3. **Given** a required attribute the submitting role cannot edit (`READ` or `HIDDEN`), **Then** it
   does not block that role's submit; the item shows **Missing required attributes** to the roles
   that can edit it.
4. **Given** items submitted from the phone (which does not know attributes in this release),
   **Then** the portal's lists flag those with missing required attributes.

### US-004 Industry packs bring starter attributes (Priority: P1)

**Acceptance Criteria**
1. **Given** an organisation on General manufacturing with no attributes, **When** any of its users
   first reads attributes, **Then** the pack's starter attributes (FR-ATTR-030) exist, `source: PACK`.
2. **Given** the Org Admin changed or archived a starter attribute, **When** the pack is seeded again
   (a new pack version), **Then** nothing they changed is overwritten and no duplicate is created
   (matched by feature and key).

### US-005 The portal shows attributes on items (Priority: P1)

**Acceptance Criteria**
1. **Given** an item's side panel, **Then** it shows the attributes the user may read, inputs only for
   those they may edit, and a required marker on required ones.
2. **Given** the Configuration page, **Then** each attribute has an access matrix (one row per role,
   Hidden / Read / Edit); the matrix scrolls inside its card at 360px.

## Requirements

- **FR-ATTR-001** Attributes are stored by web-api in the `web` schema (ADR-015). api-service and the
  mobile app neither read nor write them.
- **FR-ATTR-002** Features with attributes: `PROCEDURE`, `ROUTINE`, `INSPECTION`, `TASK`, `AUDIT`,
  `BDA`. An item is identified by feature and the id of its row in the mobile tables (`procedures`,
  `routines`, `inspections`, `Activity`, `Audit`, `bdas`); web-api checks it exists in the caller's
  organisation (and is not soft-deleted) through its read-only client.
- **FR-ATTR-003** Kinds and value rules (as SPEC-039 FR-MD-009): `TEXT` up to 500 characters,
  `NUMBER` finite, `DATE` `YYYY-MM-DD`, `CHOICE` one of 2 to 30 options, `BOOLEAN`; `null` clears.
- **FR-ATTR-004** Key `^[a-z][a-z0-9_]{1,39}$`, unique per organisation and feature (archived
  included); label 1 to 60; help text up to 160; at most 25 active attributes per feature. Key and
  kind never change after creation.
- **FR-ATTR-010** Access levels `HIDDEN`, `READ`, `EDIT` for `MANAGER`, `SUPERVISOR`, `EXPERT`,
  `OPERATOR`. `ORG_ADMIN` is always `EDIT`. `SUPER_ADMIN` has no tenant access (ADR-012 §7).
- **FR-ATTR-011** Every response is filtered by the caller's role: a `HIDDEN` attribute is absent from
  definitions, values and missing-required lists. The role is the caller's first role assignment
  (as api-service).
- **FR-ATTR-012** A write is all-or-nothing: if any named attribute is unknown, not editable or
  invalid, nothing is stored.
- **FR-ATTR-020** Submit points checked by web-api before it forwards the transition to api-service:
  procedure publish or submit for approval; routine and inspection publish; task complete or submit
  for review; audit finish; BDA submit. Phase 1 exposes the check (`/check`) and the list flag; the
  portal's own transitions call it when they are built.
- **FR-ATTR-030** General manufacturing starter attributes (version 1):

  | Feature | Key | Label | Kind | Required | Access (Mgr / Sup / Exp / Op) |
  |---|---|---|---|---|---|
  | PROCEDURE | `document_number` | Document number | TEXT | yes | E / E / R / R |
  | PROCEDURE | `revision` | Revision | TEXT | no | E / E / R / R |
  | PROCEDURE | `review_due` | Next review | DATE | no | E / R / R / H |
  | PROCEDURE | `safety_critical` | Safety critical | BOOLEAN | no | E / E / R / R |
  | ROUTINE | `frequency_basis` | Frequency basis | CHOICE: Calendar, Run hours, Cycles | no | E / E / R / R |
  | ROUTINE | `estimated_minutes` | Estimated minutes | NUMBER | no | E / E / R / R |
  | ROUTINE | `requires_lockout` | Lockout required | BOOLEAN | yes | E / E / R / R |
  | TASK | `work_order_number` | Work order number | TEXT | yes | E / E / R / E |
  | TASK | `downtime_minutes` | Downtime minutes | NUMBER | no | E / E / R / E |
  | TASK | `cost_center` | Cost center | TEXT | no | E / R / H / H |
  | AUDIT | `audit_scope` | Audit scope | CHOICE: Safety, Quality, 5S, Environmental | yes | E / E / R / R |
  | AUDIT | `external_auditor` | External auditor | BOOLEAN | no | E / E / R / R |
  | AUDIT | `corrective_action_due` | Corrective action due | DATE | no | E / E / R / R |
  | BDA | `downtime_minutes` | Downtime minutes | NUMBER | yes | E / E / R / E |
  | BDA | `root_cause_area` | Root cause area | CHOICE: People, Machine, Method, Material, Measurement, Environment | no | E / E / E / R |
  | BDA | `production_loss_units` | Production loss (units) | NUMBER | no | E / E / R / H |
  | BDA | `estimated_cost` | Estimated cost | NUMBER | no | E / R / R / H |

  `root_cause_area` is an analysis field, not a content category: the five categories (CLAUDE.md 5a)
  are untouched. Inspection has no starter attributes.
- **FR-ATTR-031** Seeding is by key: an existing attribute with the same feature and key (active or
  archived, any source) is never changed or duplicated. The pack and version seeded are recorded per
  organisation.
- **FR-ATTR-040** The portal uses the effective feature names (SPEC-039) in Configuration and panels.
  No user-facing text contains an em dash; placeholders describe the field.

## API contracts (web-api, under `/api/v1`)

Errors use `{ statusCode, code, message, attribute? }`.

```ts
type FeatureKey = 'PROCEDURE'|'ROUTINE'|'INSPECTION'|'TASK'|'AUDIT'|'BDA';
type AttributeKind = 'TEXT'|'NUMBER'|'DATE'|'CHOICE'|'BOOLEAN';
type Access = 'HIDDEN'|'READ'|'EDIT';
type AccessMatrix = { MANAGER: Access; SUPERVISOR: Access; EXPERT: Access; OPERATOR: Access }; // ORG_ADMIN always EDIT

interface AttributeDefinition {           // Org Admin view
  id: string; feature: FeatureKey; key: string; label: string; kind: AttributeKind;
  options: string[]; helpText: string | null; required: boolean; order: number;
  access: AccessMatrix; source: 'PACK'|'ORG'; archivedAt: string | null;
}
interface VisibleAttribute {              // any tenant role, filtered
  key: string; label: string; kind: AttributeKind; options: string[]; helpText: string | null;
  required: boolean; order: number; access: 'READ'|'EDIT';
  value: string | number | boolean | null;
}
interface ItemAttributes {
  feature: FeatureKey; contentId: string; attributes: VisibleAttribute[];
  missingRequired: string[];              // required, empty, and EDIT for the caller
}
```

| Method and path | Roles | Body | 200 | Errors |
|---|---|---|---|---|
| `GET /org-admin/attributes?feature=&includeArchived=true` | ORG_ADMIN | | `AttributeDefinition[]` | 400 `UNKNOWN_FEATURE` |
| `POST /org-admin/attributes` | ORG_ADMIN | `{ feature, key, label, kind, options?, helpText?, required?, access? }` | 201 `AttributeDefinition` | 400 validation, `INVALID_ACCESS`, `INVALID_OPTIONS`; 409 `ATTRIBUTE_KEY_EXISTS`, `ATTRIBUTE_LIMIT_REACHED` |
| `PUT /org-admin/attributes/:id` | ORG_ADMIN | `{ label, options, helpText, required, order, access, key?, kind? }` | `AttributeDefinition` | 400 `ATTRIBUTE_KEY_IMMUTABLE`, `ATTRIBUTE_KIND_IMMUTABLE`, `INVALID_ACCESS`; 404 `ATTRIBUTE_NOT_FOUND` |
| `DELETE /org-admin/attributes/:id` | ORG_ADMIN | | 204 (archives) | 404 |
| `POST /org-admin/attributes/:id/restore` | ORG_ADMIN | | `AttributeDefinition` | 404; 409 `ATTRIBUTE_LIMIT_REACHED` |
| `GET /attributes/:feature/:contentId` | ORG_ADMIN, MANAGER, SUPERVISOR, EXPERT, OPERATOR | | `ItemAttributes` | 400 `UNKNOWN_FEATURE`; 404 `CONTENT_NOT_FOUND` |
| `PUT /attributes/:feature/:contentId` | same | `{ values: Record<string, string\|number\|boolean\|null> }` | `ItemAttributes` | 400 `UNKNOWN_ATTRIBUTE`, `INVALID_ATTRIBUTE_VALUE`; 403 `ATTRIBUTE_NOT_EDITABLE`; 404 |
| `POST /attributes/:feature/:contentId/check` | same | | `{ ok: boolean, missingRequired: string[] }` | 404 |
| `POST /attributes/:feature/missing` | same | `{ ids: string[] }` (1 to 100) | `{ items: Record<string, string[]> }` (only ids with missing required, keys the caller can see) | 400 |

All queries are scoped by the caller's `orgId` from the verified session.

## Data model (web schema, web-api migrations)

```prisma
enum AttributeKind { TEXT NUMBER DATE CHOICE BOOLEAN }
enum AttributeSource { PACK ORG }

model AttributeDef {
  id         String          @id @default(uuid())
  orgId      String          @map("org_id")
  feature    String                                  // FeatureKey
  key        String
  label      String
  kind       AttributeKind
  options    String[]        @default([])
  helpText   String?         @map("help_text")
  required   Boolean         @default(false)
  sortOrder  Int             @map("sort_order")
  access     Json                                    // AccessMatrix
  source     AttributeSource @default(ORG)
  archivedAt DateTime?       @map("archived_at")
  createdAt  DateTime        @default(now()) @map("created_at")
  updatedAt  DateTime        @updatedAt @map("updated_at")
  updatedBy  String?         @map("updated_by")
  @@unique([orgId, feature, key])
  @@index([orgId, feature])
  @@map("attribute_defs")
}

model AttributeValues {
  id        String   @id @default(uuid())
  orgId     String   @map("org_id")
  feature   String
  contentId String   @map("content_id")
  values    Json     @default("{}")
  updatedBy String?  @map("updated_by")
  updatedAt DateTime @updatedAt @map("updated_at")
  createdAt DateTime @default(now()) @map("created_at")
  @@unique([orgId, feature, contentId])
  @@map("attribute_values")
}

model OrgAttributeSeed {
  orgId       String   @id @map("org_id")
  packId      String   @map("pack_id")
  packVersion Int      @map("pack_version")
  seededAt    DateTime @default(now()) @map("seeded_at")
  @@map("org_attribute_seeds")
}
```

No foreign keys cross into the mobile tables (different owner); `contentId` is checked on every
request through the read-only client. A purged organisation's rows are removed by web-api's own purge
step (follow-up with AB#2295).

## Notes for AI Agent

- Never send a `HIDDEN` attribute, its key or its value to that role, in any response or error.
- Read-only client: never write to the mobile tables from web-api; content changes go through
  api-service (ADR-015 §2).
- Do not touch the five categories, `CONTENT_TYPE_VISUAL` or item naming (CLAUDE.md 5a, 5c, 5k).
- No em dash in user-facing strings (5h); placeholders describe the field (5g).

## Open questions

| ID | Question |
|---|---|
| O-40-1 | Keep a history of attribute value changes (who changed what, when) for audits? |
| O-40-2 | Should Edit be limited to the user's own sites and lines (scope), as SPEC-039 O-39-5? |
| O-40-3 | Mobile adoption: show and edit attributes on the phone through web-api, or through api-service? |
| O-40-4 | Next packs' starter attributes (Food and beverage, Pharma, Oil, gas and utilities). |
