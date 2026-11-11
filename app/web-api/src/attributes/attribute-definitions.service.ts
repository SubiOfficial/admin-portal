import { Injectable } from '@nestjs/common';
import { AttributeDef, Prisma } from '@prisma/client';
import { ApiError } from '../common/api-error';
import { WebPrisma } from '../prisma/web-prisma.service';
import {
  AccessMatrix,
  FEATURES,
  FeatureKey,
  MAX_ACTIVE_PER_FEATURE,
  parseAccess,
  parseBoolean,
  parseHelpText,
  parseKey,
  parseKind,
  parseLabel,
  parseOptions,
  readMatrix,
  toFeature,
} from './attribute.logic';
import { AttributeSeeder } from './attribute-seeder.service';

export interface AttributeDefinitionDto {
  id: string;
  feature: FeatureKey;
  key: string;
  label: string;
  kind: AttributeDef['kind'];
  options: string[];
  helpText: string | null;
  required: boolean;
  order: number;
  access: AccessMatrix;
  source: 'PACK' | 'ORG';
  archivedAt: string | null;
}

export function toDefinitionDto(d: AttributeDef): AttributeDefinitionDto {
  return {
    id: d.id,
    feature: d.feature as FeatureKey,
    key: d.key,
    label: d.label,
    kind: d.kind,
    options: d.options,
    helpText: d.helpText,
    required: d.required,
    order: d.sortOrder,
    access: readMatrix(d.access),
    source: d.source,
    archivedAt: d.archivedAt ? d.archivedAt.toISOString() : null,
  };
}

/** SPEC-040 US-001: the Org Admin's attribute configuration. Every query is scoped by orgId. */
@Injectable()
export class AttributeDefinitionsService {
  constructor(
    private readonly web: WebPrisma,
    private readonly seeder: AttributeSeeder,
  ) {}

  async list(orgId: string, feature?: string, includeArchived = false): Promise<AttributeDefinitionDto[]> {
    await this.seeder.ensureSeeded(orgId);
    const f = feature ? toFeature(feature) : undefined;
    const rows = await this.web.attributeDef.findMany({
      where: { orgId, ...(f ? { feature: f } : {}), ...(includeArchived ? {} : { archivedAt: null }) },
    });
    const rank = (x: string) => (FEATURES as readonly string[]).indexOf(x);
    return rows
      .sort((a, b) => rank(a.feature) - rank(b.feature) || a.sortOrder - b.sortOrder || a.key.localeCompare(b.key))
      .map(toDefinitionDto);
  }

  async create(orgId: string, userId: string, body: unknown): Promise<AttributeDefinitionDto> {
    await this.seeder.ensureSeeded(orgId);
    const b = asObject(body);
    const feature = toFeature(typeof b.feature === 'string' ? b.feature : undefined);
    const key = parseKey(b.key);
    const label = parseLabel(b.label);
    const kind = parseKind(b.kind);
    const options = parseOptions(kind, b.options);
    const helpText = parseHelpText(b.helpText);
    const required = b.required === undefined ? false : parseBoolean(b.required, 'Required');
    const access = parseAccess(b.access);

    if (await this.web.attributeDef.findUnique({ where: { orgId_feature_key: { orgId, feature, key } } })) {
      throw new ApiError(409, 'ATTRIBUTE_KEY_EXISTS', 'This feature already has an attribute with that key, possibly archived.');
    }
    await this.assertRoom(orgId, feature);
    const last = await this.web.attributeDef.findFirst({ where: { orgId, feature }, orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
    try {
      const row = await this.web.attributeDef.create({
        data: {
          orgId,
          feature,
          key,
          label,
          kind,
          options,
          helpText,
          required,
          sortOrder: (last?.sortOrder ?? -1) + 1,
          access: access as unknown as Prisma.InputJsonValue,
          source: 'ORG',
          updatedBy: userId,
        },
      });
      return toDefinitionDto(row);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ApiError(409, 'ATTRIBUTE_KEY_EXISTS', 'This feature already has an attribute with that key, possibly archived.');
      }
      throw e;
    }
  }

  async update(orgId: string, userId: string, id: string, body: unknown): Promise<AttributeDefinitionDto> {
    const current = await this.find(orgId, id);
    const b = asObject(body);
    if (b.key !== undefined && b.key !== current.key) {
      throw new ApiError(400, 'ATTRIBUTE_KEY_IMMUTABLE', 'The key of an attribute cannot change.');
    }
    if (b.kind !== undefined && b.kind !== current.kind) {
      throw new ApiError(400, 'ATTRIBUTE_KIND_IMMUTABLE', 'The kind of an attribute cannot change.');
    }
    const data: Prisma.AttributeDefUpdateInput = { updatedBy: userId };
    if (b.label !== undefined) data.label = parseLabel(b.label);
    if (b.options !== undefined) data.options = parseOptions(current.kind, b.options);
    if (b.helpText !== undefined) data.helpText = parseHelpText(b.helpText);
    if (b.required !== undefined) data.required = parseBoolean(b.required, 'Required');
    if (b.order !== undefined) {
      if (typeof b.order !== 'number' || !Number.isInteger(b.order) || b.order < 0 || b.order > 10_000) {
        throw new ApiError(400, 'VALIDATION_FAILED', 'Order must be a whole number from 0.');
      }
      data.sortOrder = b.order;
    }
    if (b.access !== undefined) data.access = parseAccess(b.access, readMatrix(current.access)) as unknown as Prisma.InputJsonValue;
    const row = await this.web.attributeDef.update({ where: { id: current.id }, data });
    return toDefinitionDto(row);
  }

  async archive(orgId: string, userId: string, id: string): Promise<void> {
    const current = await this.find(orgId, id);
    if (current.archivedAt) return;
    await this.web.attributeDef.update({ where: { id: current.id }, data: { archivedAt: new Date(), updatedBy: userId } });
  }

  async restore(orgId: string, userId: string, id: string): Promise<AttributeDefinitionDto> {
    const current = await this.find(orgId, id);
    if (!current.archivedAt) return toDefinitionDto(current);
    await this.assertRoom(orgId, current.feature as FeatureKey);
    const row = await this.web.attributeDef.update({ where: { id: current.id }, data: { archivedAt: null, updatedBy: userId } });
    return toDefinitionDto(row);
  }

  private async find(orgId: string, id: string): Promise<AttributeDef> {
    const row = await this.web.attributeDef.findFirst({ where: { id, orgId } });
    if (!row) throw new ApiError(404, 'ATTRIBUTE_NOT_FOUND', 'This attribute was not found.');
    return row;
  }

  private async assertRoom(orgId: string, feature: FeatureKey): Promise<void> {
    const active = await this.web.attributeDef.count({ where: { orgId, feature, archivedAt: null } });
    if (active >= MAX_ACTIVE_PER_FEATURE) {
      throw new ApiError(409, 'ATTRIBUTE_LIMIT_REACHED', `A feature can have at most ${MAX_ACTIVE_PER_FEATURE} active attributes.`);
    }
  }
}

function asObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'VALIDATION_FAILED', 'Send the attribute as a JSON object.');
  }
  return body as Record<string, unknown>;
}
