import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CorePrisma } from '../prisma/core-prisma.service';
import { WebPrisma } from '../prisma/web-prisma.service';
import { attributePackFor } from './packs/general-manufacturing.attributes';

/**
 * SPEC-040 US-004 / FR-ATTR-031: an organisation gets its industry pack's starter attributes the first
 * time any of its users touches attributes, and again when the pack's version rises.
 *
 * By key, never by overwrite: a starter attribute is created only when the organisation has no
 * attribute with that feature and key (active or archived, any source). createMany with
 * skipDuplicates relies on the unique (org, feature, key), so two first requests at once are safe.
 * The pack id comes from the mobile tables (organizations.industry_pack), read-only; null means
 * General manufacturing (SPEC-039 FR-MD-004).
 */
@Injectable()
export class AttributeSeeder {
  /** org:version already checked in this process, so the check is one lookup per org per process. */
  private readonly done = new Set<string>();

  constructor(
    private readonly web: WebPrisma,
    private readonly core: CorePrisma,
  ) {}

  async ensureSeeded(orgId: string): Promise<void> {
    const org = await this.core.organization.findUnique({ where: { id: orgId }, select: { industryPack: true } });
    const pack = attributePackFor(org?.industryPack);
    const marker = `${orgId}:${pack.id}:${pack.version}`;
    if (this.done.has(marker)) return;

    const seed = await this.web.orgAttributeSeed.findUnique({ where: { orgId } });
    if (seed && seed.packId === pack.id && seed.packVersion >= pack.version) {
      this.done.add(marker);
      return;
    }

    const existing = await this.web.attributeDef.findMany({ where: { orgId }, select: { feature: true, sortOrder: true } });
    const nextOrder = new Map<string, number>();
    for (const e of existing) nextOrder.set(e.feature, Math.max(nextOrder.get(e.feature) ?? 0, e.sortOrder + 1));

    const rows: Prisma.AttributeDefCreateManyInput[] = pack.attributes.map((a) => {
      const order = nextOrder.get(a.feature) ?? 0;
      nextOrder.set(a.feature, order + 1);
      return {
        orgId,
        feature: a.feature,
        key: a.key,
        label: a.label,
        kind: a.kind,
        options: a.options ?? [],
        required: a.required,
        sortOrder: order,
        access: a.access as unknown as Prisma.InputJsonValue,
        source: 'PACK',
      };
    });

    await this.web.$transaction([
      this.web.attributeDef.createMany({ data: rows, skipDuplicates: true }),
      this.web.orgAttributeSeed.upsert({
        where: { orgId },
        create: { orgId, packId: pack.id, packVersion: pack.version },
        update: { packId: pack.id, packVersion: pack.version, seededAt: new Date() },
      }),
    ]);
    this.done.add(marker);
  }
}
