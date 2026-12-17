import { Body, Controller, Delete, Get, Param, Post, Put, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { Roles } from '../auth/decorators';
import { CorePrisma } from '../prisma/core-prisma.service';
import { ApiServiceClient } from '../gateway/api-service-client';

interface CountRow { c: number }

@Controller('org-admin')
export class OrgAdminController {
  constructor(private readonly core: CorePrisma, private readonly api: ApiServiceClient) {}

  @Get('overview')
  @Roles('ORG_ADMIN', 'MANAGER')
  async overview(@Req() req: Request) {
    const { orgId } = req.auth!;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [procDraft, procPublished, procArchived, procPending, procPublished30d,
      routinesActive, tasksOpen, tasksInProgress, tasksCreated30d, tasksCompleted30d, tasksOverdue,
      bdaTotal, bdaRecent, auditTotal, auditRecent] = await Promise.all([
      this.cnt`SELECT COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND status::text = 'DRAFT' AND archived_at IS NULL`,
      this.cnt`SELECT COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND status::text = 'PUBLISHED' AND archived_at IS NULL`,
      this.cnt`SELECT COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND archived_at IS NOT NULL`,
      this.cnt`SELECT COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND status::text = 'PENDING_APPROVAL' AND archived_at IS NULL`,
      this.cnt`SELECT COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND published_at >= ${thirtyDaysAgo}`,
      this.cnt`SELECT COUNT(*)::int AS c FROM routines WHERE org_id = ${orgId} AND deleted_at IS NULL AND status::text = 'Active'`,
      this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND status::text = 'OPEN'`,
      this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND status::text = 'IN_PROGRESS'`,
      this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "createdAt" >= ${thirtyDaysAgo}`,
      this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "completedAt" >= ${thirtyDaysAgo}`,
      this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND status::text IN ('OPEN','IN_PROGRESS') AND "dueDate" < NOW()`,
      this.cnt`SELECT COUNT(*)::int AS c FROM bdas WHERE org_id = ${orgId} AND deleted_at IS NULL`,
      this.cnt`SELECT COUNT(*)::int AS c FROM bdas WHERE org_id = ${orgId} AND deleted_at IS NULL AND created_at >= ${thirtyDaysAgo}`,
      this.cnt`SELECT COUNT(*)::int AS c FROM audit_definitions WHERE org_id = ${orgId}`,
      this.cnt`SELECT COUNT(*)::int AS c FROM audit_definitions WHERE org_id = ${orgId} AND created_at >= ${thirtyDaysAgo}`,
    ]);

    return {
      procedures: { draft: procDraft, pendingApproval: procPending, published: procPublished, archived: procArchived, publishedLast30d: procPublished30d },
      routines: { active: routinesActive, inactive: 0, inspectionsPublished: 0 },
      tasks: { open: tasksOpen, inProgress: tasksInProgress, submittedForReview: 0, redoRequired: 0, overdue: tasksOverdue, createdLast30d: tasksCreated30d, completedLast30d: tasksCompleted30d },
      audits: { total: auditTotal, last30d: auditRecent },
      bdas: { total: bdaTotal, last30d: bdaRecent },
      monthly: [],
    };
  }

  @Get('trail')
  @Roles('ORG_ADMIN', 'MANAGER')
  async trail(@Query('page') pageStr?: string, @Query('limit') limitStr?: string) {
    const page = Math.max(Number(pageStr) || 1, 1);
    const limit = Math.min(Math.max(Number(limitStr) || 50, 1), 100);
    return { items: [], page, limit, total: 0 };
  }

  @Get('contacts')
  @Roles('ORG_ADMIN')
  async contacts(@Req() req: Request) {
    const { orgId } = req.auth!;
    const contacts = await this.core.$queryRaw<
      { id: string; name: string; title: string | null; email: string; phone: string | null; contact_type: string; updated_at: Date }[]
    >`SELECT id, name, title, email, phone, contact_type::text, updated_at FROM org_contacts WHERE org_id = ${orgId} ORDER BY created_at`;
    return {
      items: contacts.map((c) => ({
        id: c.id, name: c.name, title: c.title, email: c.email, phone: c.phone,
        contactType: c.contact_type, updatedAt: c.updated_at.toISOString(),
      })),
    };
  }

  @Post('contacts')
  @Roles('ORG_ADMIN')
  async createContact(@Req() req: Request, @Body() body: any) {
    return this.api.forward(req, 'POST', '/api/v1/org-admin/contacts', body);
  }

  @Put('contacts/:id')
  @Roles('ORG_ADMIN')
  async updateContact(@Req() req: Request, @Param('id') id: string, @Body() body: any) {
    return this.api.forward(req, 'PUT', `/api/v1/org-admin/contacts/${encodeURIComponent(id)}`, body);
  }

  @Delete('contacts/:id')
  @Roles('ORG_ADMIN')
  async deleteContact(@Req() req: Request, @Param('id') id: string) {
    return this.api.forward(req, 'DELETE', `/api/v1/org-admin/contacts/${encodeURIComponent(id)}`);
  }

  @Get('users')
  @Roles('ORG_ADMIN')
  async users(@Req() req: Request) {
    const { orgId } = req.auth!;
    const rows = await this.core.$queryRaw<
      { id: string; email: string; first_name: string | null; last_name: string | null; status: string; last_login_at: Date | null; invited_at: Date | null; role: string | null }[]
    >`SELECT u.id, u.email, u.first_name, u.last_name, u.status::text, u.last_login_at, u.invited_at,
             r.role::text
      FROM users u
      LEFT JOIN role_assignments r ON r.user_id = u.id
      WHERE u.org_id = ${orgId}
      ORDER BY u.status ASC, u.email ASC`;

    interface UserEntry { id: string; email: string; firstName: string | null; lastName: string | null; status: string; roles: string[]; lastLoginAt: string | null; createdAt: string | null }
    const grouped = new Map<string, UserEntry>();
    for (const row of rows) {
      const existing = grouped.get(row.id);
      if (!existing) {
        let firstName = row.first_name;
        const lastName = row.last_name;
        if (!firstName && !lastName && row.email) {
          const local = row.email.split('@')[0];
          firstName = local.replace(/[._]/g, ' ').split(' ').filter(Boolean).map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ');
        }
        const newEntry: UserEntry = {
          id: row.id,
          email: row.email,
          firstName,
          lastName,
          status: row.status,
          roles: row.role ? [row.role] : [],
          lastLoginAt: row.last_login_at?.toISOString() ?? null,
          createdAt: row.invited_at?.toISOString() ?? null,
        };
        grouped.set(row.id, newEntry);
      } else if (row.role && !existing.roles.includes(row.role)) {
        existing.roles.push(row.role);
      }
    }
    const items = [...grouped.values()];
    return { items, total: items.length };
  }

  @Get('users/stats')
  @Roles('ORG_ADMIN')
  async userStats(@Req() req: Request) {
    const { orgId } = req.auth!;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const statusRows = await this.core.$queryRaw<{ status: string; c: number }[]>`
      SELECT status::text, COUNT(*)::int AS c FROM users WHERE org_id = ${orgId} GROUP BY status`;
    const roleRows = await this.core.$queryRaw<{ role: string; c: number }[]>`
      SELECT r.role::text, COUNT(*)::int AS c FROM role_assignments r
      JOIN users u ON u.id = r.user_id
      WHERE u.org_id = ${orgId} AND u.status = 'ACTIVE'
      GROUP BY r.role`;
    const [activeLast30d] = await Promise.all([
      this.cnt`SELECT COUNT(*)::int AS c FROM users WHERE org_id = ${orgId} AND status = 'ACTIVE' AND last_login_at >= ${thirtyDaysAgo}`,
    ]);

    const total = statusRows.reduce((s, r) => s + r.c, 0);
    const byStatus = (st: string) => statusRows.find((r) => r.status === st)?.c ?? 0;
    return {
      total,
      active: byStatus('ACTIVE'),
      invited: byStatus('INVITED'),
      suspended: byStatus('SUSPENDED'),
      deactivated: byStatus('DEACTIVATED'),
      activeLast30d,
      byRole: Object.fromEntries(roleRows.map((r) => [r.role, r.c])),
    };
  }

  @Get('billing')
  @Roles('ORG_ADMIN')
  async billing(@Req() req: Request) {
    const { orgId } = req.auth!;
    const rows = await this.core.$queryRaw<
      { id: string; name: string; subscription_status: string; trial_ends_at: Date | null; seat_limit: number; seats_used: number; industry: string | null; country: string | null; created_at: Date }[]
    >`SELECT id, name, subscription_status::text, trial_ends_at, seat_limit, seats_used, industry, country, created_at
      FROM organizations WHERE id = ${orgId}`;

    if (rows.length === 0) {
      return { orgName: orgId, subscription: { status: 'UNKNOWN', trialEndsAt: null }, seats: { limit: 0, used: 0 }, plan: { industry: null, country: null }, createdAt: null };
    }
    const org = rows[0];
    return {
      orgName: org.name,
      subscription: { status: org.subscription_status, trialEndsAt: org.trial_ends_at?.toISOString() ?? null },
      seats: { limit: org.seat_limit, used: org.seats_used },
      plan: { industry: org.industry, country: org.country },
      createdAt: org.created_at.toISOString(),
    };
  }

  @Get('metadata')
  @Roles('ORG_ADMIN', 'MANAGER', 'SUPERVISOR', 'EXPERT')
  async metadata() {
    return this.buildMetadataResponse();
  }

  private buildMetadataResponse() {
    return {
      orgId: 'demo-org',
      pack: { id: 'GENERAL_MANUFACTURING', name: 'General manufacturing', version: 1 },
      metadataVersion: 1,
      modules: [],
      fields: {},
    };
  }

  private async cnt(strings: TemplateStringsArray, ...values: unknown[]): Promise<number> {
    const rows = await this.core.$queryRaw<CountRow[]>(strings, ...values);
    return rows[0]?.c ?? 0;
  }
}
