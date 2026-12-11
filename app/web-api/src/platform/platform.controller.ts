import { Body, Controller, Delete, Get, Param, Post, Put, Req } from '@nestjs/common';
import { Request } from 'express';
import { Roles } from '../auth/decorators';
import { ApiError } from '../common/api-error';
import { CorePrisma } from '../prisma/core-prisma.service';
import { ApiServiceClient } from '../gateway/api-service-client';

interface OrgRow {
  id: string;
  name: string;
  industry: string | null;
  country: string | null;
  website: string | null;
  subscription_status: string;
  trial_ends_at: Date | null;
  seat_limit: number;
  seats_used: number;
  purged_at: Date | null;
  industry_pack: string | null;
}

interface ContactRow {
  id: string;
  name: string;
  title: string | null;
  email: string;
  phone: string | null;
  contact_type: string;
  updated_at: Date;
}

interface UserRow {
  id: string;
  status: string;
  last_login_at: Date | null;
}

interface RoleRow {
  user_id: string;
  role: string;
}

function mapContact(c: ContactRow) {
  return { id: c.id, name: c.name, title: c.title, email: c.email, phone: c.phone, contactType: c.contact_type, updatedAt: c.updated_at.toISOString() };
}

function mapTenant(org: OrgRow, contacts: ContactRow[], activeUsers30d = 0) {
  const primary = contacts.find((c) => c.contact_type === 'PRIMARY') ?? contacts[0] ?? null;
  return {
    orgId: org.id,
    name: org.name,
    industry: org.industry,
    country: org.country,
    subscription: { status: org.subscription_status, trialEndsAt: org.trial_ends_at?.toISOString() ?? null },
    seats: { limit: org.seat_limit, used: org.seats_used },
    primaryContact: primary ? mapContact(primary) : null,
    contactCount: contacts.length,
    activeUsers30d,
    lastActivityAt: null,
    health: 'OK' as const,
    reasons: [],
  };
}

@Controller('platform')
export class PlatformController {
  constructor(private readonly core: CorePrisma, private readonly api: ApiServiceClient) {}

  @Get('insights')
  @Roles('SUPER_ADMIN')
  async insights() {
    const orgs = await this.core.$queryRaw<OrgRow[]>`
      SELECT id, name, industry, country, website, subscription_status::text, trial_ends_at, seat_limit, seats_used, purged_at, industry_pack
      FROM organizations WHERE purged_at IS NULL
    `;
    const users = await this.core.$queryRaw<UserRow[]>`SELECT id, status, last_login_at FROM users WHERE status = 'ACTIVE'`;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const activeLast30d = users.filter((u) => u.last_login_at && u.last_login_at >= thirtyDaysAgo).length;
    const totalSeats = orgs.reduce((s, o) => s + (o.seat_limit ?? 0), 0);
    const usedSeats = orgs.reduce((s, o) => s + (o.seats_used ?? 0), 0);

    return {
      generatedAt: new Date().toISOString(),
      tenants: {
        total: orgs.length,
        trial: orgs.filter((o) => o.subscription_status === 'TRIAL').length,
        active: orgs.filter((o) => o.subscription_status === 'ACTIVE').length,
        expired: orgs.filter((o) => o.subscription_status === 'EXPIRED').length,
      },
      seats: { limit: totalSeats, used: usedSeats },
      users: { active: users.length, activeLast30d },
      adoption: [],
      ai: { month: new Date().toISOString().slice(0, 7), jobs: 0, estCostUsd: 0 },
      monthly: [],
      attention: [],
    };
  }

  @Get('tenants')
  @Roles('SUPER_ADMIN')
  async tenants() {
    const orgs = await this.core.$queryRaw<OrgRow[]>`
      SELECT id, name, industry, country, website, subscription_status::text, trial_ends_at, seat_limit, seats_used, purged_at, industry_pack
      FROM organizations WHERE purged_at IS NULL
    `;
    const items = await Promise.all(
      orgs.map(async (org) => {
        const contacts = await this.core.$queryRaw<ContactRow[]>`
          SELECT id, name, title, email, phone, contact_type::text, updated_at FROM org_contacts WHERE org_id = ${org.id} ORDER BY created_at LIMIT 3
        `;
        return mapTenant(org, contacts);
      }),
    );
    return { items };
  }

  @Get('tenants/:orgId')
  @Roles('SUPER_ADMIN')
  async tenant(@Param('orgId') orgId: string) {
    const orgs = await this.core.$queryRaw<OrgRow[]>`
      SELECT id, name, industry, country, website, subscription_status::text, trial_ends_at, seat_limit, seats_used, purged_at, industry_pack
      FROM organizations WHERE id = ${orgId}
    `;
    if (orgs.length === 0) throw new ApiError(404, 'TENANT_NOT_FOUND', 'This organisation no longer exists.');
    const org = orgs[0];

    const contacts = await this.core.$queryRaw<ContactRow[]>`
      SELECT id, name, title, email, phone, contact_type::text, updated_at FROM org_contacts WHERE org_id = ${orgId} ORDER BY created_at
    `;
    const users = await this.core.$queryRaw<UserRow[]>`SELECT id, status, last_login_at FROM users WHERE org_id = ${orgId}`;
    const roles = await this.core.$queryRaw<RoleRow[]>`SELECT user_id, role::text FROM role_assignments WHERE user_id = ANY(${users.map((u) => u.id)})`;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const byRole: Record<string, number> = {};
    for (const r of roles) {
      const u = users.find((u) => u.id === r.user_id);
      if (u?.status === 'ACTIVE') byRole[r.role] = (byRole[r.role] ?? 0) + 1;
    }

    return {
      tenant: mapTenant(org, contacts, users.filter((u) => u.last_login_at && u.last_login_at >= thirtyDaysAgo).length),
      profile: {
        industry: org.industry,
        country: org.country,
        website: org.website,
        industryPack: org.industry_pack ? { id: org.industry_pack, name: org.industry_pack, version: 1 } : null,
      },
      contacts: contacts.map(mapContact),
      usage: {
        generatedAt: new Date().toISOString(),
        users: {
          active: users.filter((u) => u.status === 'ACTIVE').length,
          invited: users.filter((u) => u.status === 'INVITED').length,
          suspended: users.filter((u) => u.status === 'SUSPENDED').length,
          deactivated: users.filter((u) => u.status === 'DEACTIVATED').length,
          activeLast30d: users.filter((u) => u.last_login_at && u.last_login_at >= thirtyDaysAgo).length,
          byRole,
        },
        content: {
          procedures: { draft: 0, pendingApproval: 0, published: 0, archived: 0, publishedLast30d: 0 },
          routines: { active: 0, inactive: 0, inspectionsPublished: 0 },
          tasks: { open: 0, inProgress: 0, submittedForReview: 0, redoRequired: 0, overdue: 0, createdLast30d: 0, completedLast30d: 0 },
          audits: { total: 0, last30d: 0 },
          bdas: { total: 0, last30d: 0 },
          monthly: [],
        },
        ai: { month: new Date().toISOString().slice(0, 7), jobs: 0, estCostUsd: 0, capUsd: null },
        adoption: {},
      },
    };
  }

  @Put('tenants/:orgId/profile')
  @Roles('SUPER_ADMIN')
  async updateProfile(@Req() req: Request, @Param('orgId') orgId: string, @Body() body: any) {
    return this.api.forward(req, 'PUT', `/api/v1/platform/tenants/${encodeURIComponent(orgId)}/profile`, body);
  }

  @Post('tenants/:orgId/contacts')
  @Roles('SUPER_ADMIN')
  async createContact(@Req() req: Request, @Param('orgId') orgId: string, @Body() body: any) {
    return this.api.forward(req, 'POST', `/api/v1/platform/tenants/${encodeURIComponent(orgId)}/contacts`, body);
  }

  @Put('tenants/:orgId/contacts/:id')
  @Roles('SUPER_ADMIN')
  async updateContact(@Req() req: Request, @Param('orgId') orgId: string, @Param('id') id: string, @Body() body: any) {
    return this.api.forward(req, 'PUT', `/api/v1/platform/tenants/${encodeURIComponent(orgId)}/contacts/${encodeURIComponent(id)}`, body);
  }

  @Delete('tenants/:orgId/contacts/:id')
  @Roles('SUPER_ADMIN')
  async deleteContact(@Req() req: Request, @Param('orgId') orgId: string, @Param('id') id: string) {
    return this.api.forward(req, 'DELETE', `/api/v1/platform/tenants/${encodeURIComponent(orgId)}/contacts/${encodeURIComponent(id)}`);
  }

  @Get('packs')
  @Roles('SUPER_ADMIN')
  packs() {
    return [{ id: 'GENERAL_MANUFACTURING', name: 'General manufacturing', version: 1, description: 'Standard procedures, routines and inspections for general manufacturing environments.', starterFieldCount: 0 }];
  }

  @Put('tenants/:orgId/pack')
  @Roles('SUPER_ADMIN')
  async applyPack(@Req() req: Request, @Param('orgId') orgId: string, @Body() body: any) {
    return this.api.forward(req, 'PUT', `/api/v1/platform/tenants/${encodeURIComponent(orgId)}/pack`, body);
  }
}
