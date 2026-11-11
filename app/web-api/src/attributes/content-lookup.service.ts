import { Injectable } from '@nestjs/common';
import { CorePrisma } from '../prisma/core-prisma.service';
import { FeatureKey } from './attribute.logic';

/**
 * SPEC-040 FR-ATTR-002: does an item exist in the caller's organisation? Read-only, through the core
 * client. Soft-deleted routines, inspections and BDAs count as gone. Attributes never point at the
 * mobile tables with a foreign key (different owner, ADR-015), so this check runs on every request.
 */
@Injectable()
export class ContentLookup {
  constructor(private readonly core: CorePrisma) {}

  /** The ids, of those given, that exist in the organisation. */
  async existing(feature: FeatureKey, orgId: string, ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const where = { id: { in: ids }, orgId };
    const select = { id: true } as const;
    let rows: { id: string }[];
    switch (feature) {
      case 'PROCEDURE':
        rows = await this.core.procedure.findMany({ where, select });
        break;
      case 'ROUTINE':
        rows = await this.core.routine.findMany({ where: { ...where, deletedAt: null }, select });
        break;
      case 'INSPECTION':
        rows = await this.core.inspection.findMany({ where: { ...where, deletedAt: null }, select });
        break;
      case 'TASK':
        rows = await this.core.activity.findMany({ where, select });
        break;
      case 'AUDIT':
        rows = await this.core.audit.findMany({ where, select });
        break;
      case 'BDA':
        rows = await this.core.bda.findMany({ where: { ...where, deletedAt: null }, select });
        break;
      default:
        rows = [];
    }
    return new Set(rows.map((r) => r.id));
  }

  async exists(feature: FeatureKey, orgId: string, id: string): Promise<boolean> {
    return (await this.existing(feature, orgId, [id])).has(id);
  }
}
