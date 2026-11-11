// SPEC-040 FR-ATTR-030: General manufacturing starter attributes, version 1. One row per spec row.
// Access columns are Manager / Supervisor / Expert / Operator; the Org Admin is always Edit.
// `root_cause_area` is an analysis field, not a content category (CLAUDE.md 5a is untouched).

import { AccessMatrix, AttributeKind, FeatureKey } from '../attribute.logic';

export interface PackAttribute {
  feature: FeatureKey;
  key: string;
  label: string;
  kind: AttributeKind;
  options?: string[];
  required: boolean;
  access: AccessMatrix;
}

const E = 'EDIT' as const;
const R = 'READ' as const;
const H = 'HIDDEN' as const;
const acc = (manager: typeof E | typeof R | typeof H, supervisor: typeof E | typeof R | typeof H, expert: typeof E | typeof R | typeof H, operator: typeof E | typeof R | typeof H): AccessMatrix => ({
  MANAGER: manager,
  SUPERVISOR: supervisor,
  EXPERT: expert,
  OPERATOR: operator,
});

export const GENERAL_MANUFACTURING_ATTRIBUTES: { id: 'GENERAL_MANUFACTURING'; version: number; attributes: PackAttribute[] } = {
  id: 'GENERAL_MANUFACTURING',
  version: 1,
  attributes: [
    { feature: 'PROCEDURE', key: 'document_number', label: 'Document number', kind: 'TEXT', required: true, access: acc(E, E, R, R) },
    { feature: 'PROCEDURE', key: 'revision', label: 'Revision', kind: 'TEXT', required: false, access: acc(E, E, R, R) },
    { feature: 'PROCEDURE', key: 'review_due', label: 'Next review', kind: 'DATE', required: false, access: acc(E, R, R, H) },
    { feature: 'PROCEDURE', key: 'safety_critical', label: 'Safety critical', kind: 'BOOLEAN', required: false, access: acc(E, E, R, R) },
    { feature: 'ROUTINE', key: 'frequency_basis', label: 'Frequency basis', kind: 'CHOICE', options: ['Calendar', 'Run hours', 'Cycles'], required: false, access: acc(E, E, R, R) },
    { feature: 'ROUTINE', key: 'estimated_minutes', label: 'Estimated minutes', kind: 'NUMBER', required: false, access: acc(E, E, R, R) },
    { feature: 'ROUTINE', key: 'requires_lockout', label: 'Lockout required', kind: 'BOOLEAN', required: true, access: acc(E, E, R, R) },
    { feature: 'TASK', key: 'work_order_number', label: 'Work order number', kind: 'TEXT', required: true, access: acc(E, E, R, E) },
    { feature: 'TASK', key: 'downtime_minutes', label: 'Downtime minutes', kind: 'NUMBER', required: false, access: acc(E, E, R, E) },
    { feature: 'TASK', key: 'cost_center', label: 'Cost center', kind: 'TEXT', required: false, access: acc(E, R, H, H) },
    { feature: 'AUDIT', key: 'audit_scope', label: 'Audit scope', kind: 'CHOICE', options: ['Safety', 'Quality', '5S', 'Environmental'], required: true, access: acc(E, E, R, R) },
    { feature: 'AUDIT', key: 'external_auditor', label: 'External auditor', kind: 'BOOLEAN', required: false, access: acc(E, E, R, R) },
    { feature: 'AUDIT', key: 'corrective_action_due', label: 'Corrective action due', kind: 'DATE', required: false, access: acc(E, E, R, R) },
    { feature: 'BDA', key: 'downtime_minutes', label: 'Downtime minutes', kind: 'NUMBER', required: true, access: acc(E, E, R, E) },
    { feature: 'BDA', key: 'root_cause_area', label: 'Root cause area', kind: 'CHOICE', options: ['People', 'Machine', 'Method', 'Material', 'Measurement', 'Environment'], required: false, access: acc(E, E, E, R) },
    { feature: 'BDA', key: 'production_loss_units', label: 'Production loss (units)', kind: 'NUMBER', required: false, access: acc(E, E, R, H) },
    { feature: 'BDA', key: 'estimated_cost', label: 'Estimated cost', kind: 'NUMBER', required: false, access: acc(E, R, R, H) },
  ],
};

export const DEFAULT_PACK_ID = 'GENERAL_MANUFACTURING';

/** Packs with starter attributes; an unknown or retired pack id falls back to General manufacturing. */
const ATTRIBUTE_PACKS = { GENERAL_MANUFACTURING: GENERAL_MANUFACTURING_ATTRIBUTES } as const;

export function attributePackFor(packId: string | null | undefined) {
  return ATTRIBUTE_PACKS[(packId ?? DEFAULT_PACK_ID) as keyof typeof ATTRIBUTE_PACKS] ?? GENERAL_MANUFACTURING_ATTRIBUTES;
}
