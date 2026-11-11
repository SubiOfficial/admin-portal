import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthContext } from '../auth/auth-context';
import { ApiError } from '../common/api-error';
import { WebPrisma } from '../prisma/web-prisma.service';
import {
  FeatureKey,
  VisibleAttribute,
  applyWrite,
  missingRequired,
  missingRequiredVisible,
  toFeature,
  visibleAttributes,
} from './attribute.logic';
import { AttributeSeeder } from './attribute-seeder.service';
import { ContentLookup } from './content-lookup.service';

export interface ItemAttributes {
  feature: FeatureKey;
  contentId: string;
  attributes: VisibleAttribute[];
  missingRequired: string[];
}

/** SPEC-040 US-002 / US-003: an item's attributes, filtered and validated by the caller's role. */
@Injectable()
export class ItemAttributesService {
  constructor(
    private readonly web: WebPrisma,
    private readonly seeder: AttributeSeeder,
    private readonly content: ContentLookup,
  ) {}

  async get(auth: AuthContext, featureParam: string, contentId: string): Promise<ItemAttributes> {
    const feature = toFeature(featureParam);
    await this.assertItem(auth, feature, contentId);
    const [defs, stored] = await Promise.all([this.defs(auth.orgId, feature), this.stored(auth.orgId, feature, contentId)]);
    return this.view(auth, feature, contentId, defs, stored);
  }

  async put(auth: AuthContext, featureParam: string, contentId: string, body: unknown): Promise<ItemAttributes> {
    const feature = toFeature(featureParam);
    await this.assertItem(auth, feature, contentId);
    const values = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>).values : undefined;
    const [defs, stored] = await Promise.all([this.defs(auth.orgId, feature), this.stored(auth.orgId, feature, contentId)]);
    // All-or-nothing: applyWrite throws before anything is written (FR-ATTR-012).
    const next = applyWrite(defs, auth.role, stored, values);
    await this.web.attributeValues.upsert({
      where: { orgId_feature_contentId: { orgId: auth.orgId, feature, contentId } },
      create: { orgId: auth.orgId, feature, contentId, values: next as Prisma.InputJsonValue, updatedBy: auth.userId },
      update: { values: next as Prisma.InputJsonValue, updatedBy: auth.userId },
    });
    return this.view(auth, feature, contentId, defs, next);
  }

  /** FR-ATTR-020: may this caller submit or publish the item? */
  async check(auth: AuthContext, featureParam: string, contentId: string): Promise<{ ok: boolean; missingRequired: string[] }> {
    const item = await this.get(auth, featureParam, contentId);
    return { ok: item.missingRequired.length === 0, missingRequired: item.missingRequired };
  }

  /** US-003 AC-4: the list flag. Only ids with something missing; unknown ids are left out. */
  async missing(auth: AuthContext, featureParam: string, body: unknown): Promise<{ items: Record<string, string[]> }> {
    const feature = toFeature(featureParam);
    const raw = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>).ids : undefined;
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > 100 || raw.some((id) => typeof id !== 'string' || !id.trim())) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Send 1 to 100 item ids.');
    }
    const ids = [...new Set(raw as string[])];
    const [found, defs, rows] = await Promise.all([
      this.content.existing(feature, auth.orgId, ids),
      this.defs(auth.orgId, feature),
      this.web.attributeValues.findMany({ where: { orgId: auth.orgId, feature, contentId: { in: ids } } }),
    ]);
    const byId = new Map(rows.map((r) => [r.contentId, asRecord(r.values)]));
    const items: Record<string, string[]> = {};
    for (const id of ids) {
      if (!found.has(id)) continue;
      const keys = missingRequiredVisible(visibleAttributes(defs, auth.role, byId.get(id) ?? {}));
      if (keys.length) items[id] = keys;
    }
    return { items };
  }

  private view(auth: AuthContext, feature: FeatureKey, contentId: string, defs: Awaited<ReturnType<ItemAttributesService['defs']>>, stored: Record<string, unknown>): ItemAttributes {
    const attributes = visibleAttributes(defs, auth.role, stored);
    return { feature, contentId, attributes, missingRequired: missingRequired(attributes) };
  }

  private async assertItem(auth: AuthContext, feature: FeatureKey, contentId: string): Promise<void> {
    if (!(await this.content.exists(feature, auth.orgId, contentId))) {
      throw new ApiError(404, 'CONTENT_NOT_FOUND', 'This item was not found.');
    }
  }

  private async defs(orgId: string, feature: FeatureKey) {
    await this.seeder.ensureSeeded(orgId);
    return this.web.attributeDef.findMany({ where: { orgId, feature } });
  }

  private async stored(orgId: string, feature: FeatureKey, contentId: string): Promise<Record<string, unknown>> {
    const row = await this.web.attributeValues.findUnique({ where: { orgId_feature_contentId: { orgId, feature, contentId } } });
    return asRecord(row?.values);
  }
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}
