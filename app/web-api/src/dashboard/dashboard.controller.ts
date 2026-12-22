import { Controller, Get, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { CorePrisma } from '../prisma/core-prisma.service';

interface StatusCount { status: string; c: number }
interface RoleCount { role: string; c: number }
interface RecentActivity { id: string; title: string; status: string; assignedToName: string | null; createdAt: Date }
interface CountRow { c: number }

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly core: CorePrisma) {}

  @Get('home')
  async home(@Req() req: Request, @Query('days') daysStr?: string) {
    const { orgId } = req.auth!;
    const days = Number(daysStr) || 0;
    const since = days > 0 ? new Date(Date.now() - days * 86400000) : null;

    const [procedures, guides, routines, inspections, bdas, taskCount, inProgress, audits, areaMaps, scheduled, finishedAhead, completedOnTime, delayedCompletion, pendingAction] = await Promise.all([
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND archived_at IS NULL AND status::text IN ('PUBLISHED', 'PENDING_APPROVAL') AND (template_mode IS NULL OR template_mode::text = 'PROCEDURE') AND created_at >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND archived_at IS NULL AND status::text IN ('PUBLISHED', 'PENDING_APPROVAL') AND (template_mode IS NULL OR template_mode::text = 'PROCEDURE')`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND archived_at IS NULL AND status::text IN ('PUBLISHED', 'PENDING_APPROVAL') AND template_mode::text = 'GUIDE' AND created_at >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND archived_at IS NULL AND status::text IN ('PUBLISHED', 'PENDING_APPROVAL') AND template_mode::text = 'GUIDE'`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM routines WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text IN ('Published', 'PendingApproval') AND created_at >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM routines WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text IN ('Published', 'PendingApproval')`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM inspections WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text IN ('Published', 'PendingApproval') AND created_at >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM inspections WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text IN ('Published', 'PendingApproval')`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM bdas WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text IN ('Published', 'PendingApproval') AND created_at >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM bdas WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text IN ('Published', 'PendingApproval')`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND status::text IN ('OPEN', 'IN_PROGRESS', 'SUBMITTED_FOR_REVIEW', 'REDO_REQUIRED') AND "createdAt" >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND status::text IN ('OPEN', 'IN_PROGRESS', 'SUBMITTED_FOR_REVIEW', 'REDO_REQUIRED')`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND status::text = 'IN_PROGRESS' AND "createdAt" >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND status::text = 'IN_PROGRESS'`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM audit_definitions WHERE org_id = ${orgId} AND created_at >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM audit_definitions WHERE org_id = ${orgId}`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM area_maps WHERE org_id = ${orgId} AND status::text = 'ACTIVE' AND created_at >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM area_maps WHERE org_id = ${orgId} AND status::text = 'ACTIVE'`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "dueDate" IS NOT NULL AND "createdAt" >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "dueDate" IS NOT NULL`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "dueDate" IS NOT NULL AND status::text = 'COMPLETE' AND "completedAt"::date < "dueDate"::date AND "createdAt" >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "dueDate" IS NOT NULL AND status::text = 'COMPLETE' AND "completedAt"::date < "dueDate"::date`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "dueDate" IS NOT NULL AND status::text = 'COMPLETE' AND "completedAt"::date = "dueDate"::date AND "createdAt" >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "dueDate" IS NOT NULL AND status::text = 'COMPLETE' AND "completedAt"::date = "dueDate"::date`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "dueDate" IS NOT NULL AND status::text = 'COMPLETE' AND "completedAt"::date > "dueDate"::date AND "createdAt" >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "dueDate" IS NOT NULL AND status::text = 'COMPLETE' AND "completedAt"::date > "dueDate"::date`,
      since
        ? this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "dueDate" IS NOT NULL AND status::text IN ('OPEN', 'IN_PROGRESS', 'SUBMITTED_FOR_REVIEW', 'REDO_REQUIRED') AND "createdAt" >= ${since}`
        : this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND "dueDate" IS NOT NULL AND status::text IN ('OPEN', 'IN_PROGRESS', 'SUBMITTED_FOR_REVIEW', 'REDO_REQUIRED')`,
    ]);
    return {
      kpis: {
        tasks: { count: taskCount, inProgress },
        procedures,
        routines,
        inspections,
        bda: bdas,
        audits,
        guides,
        areaMaps,
      },
      schedule: {
        total: scheduled,
        onTimePct: scheduled > 0 ? Math.round(((completedOnTime + finishedAhead) / scheduled) * 100) : 0,
        pastDueOpen: pendingAction,
      },
      activityOverview: {
        scheduled,
        completedOnTime,
        finishedAhead,
        delayedCompletion,
        pendingAction,
      },
    };
  }

  @Get('my-tasks')
  async myTasks(@Req() req: Request) {
    const { orgId, userId } = req.auth!;
    const tasks = await this.core.$queryRaw<any[]>`
      SELECT id, title, status::text, activity_type::text as type, "assignedToName",
             "dueDate", "assetFullPath", "createdAt"
      FROM "Activity"
      WHERE "orgId" = ${orgId}
        AND "assignedTo" = ${userId}
        AND status::text IN ('OPEN', 'IN_PROGRESS', 'REDO_REQUIRED')
      ORDER BY "dueDate" ASC NULLS LAST, "createdAt" DESC
      LIMIT 10
    `;
    return tasks.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      type: t.type,
      assignedTo: t.assignedToName,
      dueDate: t.dueDate?.toISOString() ?? null,
      asset: t.assetFullPath,
      createdAt: t.createdAt?.toISOString(),
    }));
  }

  @Get('summary')
  async summary(@Req() req: Request, @Query('days') daysStr?: string) {
    const { orgId, userId } = req.auth!;
    const days = Number(daysStr) || 0;
    const since = days > 0 ? new Date(Date.now() - days * 86400000) : null;

    const [usersByStatus, usersByRole, procByStatus, tasksByStatus, recentActivities, orgRow, reviewableCount, routinePending, inspectionPending, bdaPending, flixPending, concernPending, plannedAuditPending, auditDefPending] = await Promise.all([
      this.core.$queryRaw<StatusCount[]>`SELECT status::text, COUNT(*)::int AS c FROM users WHERE org_id = ${orgId} GROUP BY status`,
      this.core.$queryRaw<RoleCount[]>`SELECT r.role::text, COUNT(*)::int AS c FROM role_assignments r JOIN users u ON u.id = r.user_id WHERE u.org_id = ${orgId} AND u.status = 'ACTIVE' GROUP BY r.role`,
      since
        ? this.core.$queryRaw<StatusCount[]>`SELECT status::text, COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND archived_at IS NULL AND (template_mode IS NULL OR template_mode::text IN ('PROCEDURE', 'GUIDE')) AND created_at >= ${since} GROUP BY status`
        : this.core.$queryRaw<StatusCount[]>`SELECT status::text, COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND archived_at IS NULL AND (template_mode IS NULL OR template_mode::text IN ('PROCEDURE', 'GUIDE')) GROUP BY status`,
      since
        ? this.core.$queryRaw<StatusCount[]>`SELECT status::text, COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND status::text IN ('OPEN', 'IN_PROGRESS', 'SUBMITTED_FOR_REVIEW', 'REDO_REQUIRED', 'COMPLETE') AND "createdAt" >= ${since} GROUP BY status`
        : this.core.$queryRaw<StatusCount[]>`SELECT status::text, COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND status::text IN ('OPEN', 'IN_PROGRESS', 'SUBMITTED_FOR_REVIEW', 'REDO_REQUIRED', 'COMPLETE') GROUP BY status`,
      since
        ? this.core.$queryRaw<RecentActivity[]>`SELECT id, title, status::text, "assignedToName", "createdAt" FROM "Activity" WHERE "orgId" = ${orgId} AND "createdAt" >= ${since} ORDER BY "createdAt" DESC LIMIT 10`
        : this.core.$queryRaw<RecentActivity[]>`SELECT id, title, status::text, "assignedToName", "createdAt" FROM "Activity" WHERE "orgId" = ${orgId} ORDER BY "createdAt" DESC LIMIT 10`,
      this.core.$queryRaw<{ name: string }[]>`SELECT name FROM organizations WHERE id = ${orgId}`,
      this.cnt`SELECT COUNT(*)::int AS c FROM "Activity" WHERE "orgId" = ${orgId} AND status::text = 'SUBMITTED_FOR_REVIEW' AND "assignedTo" != ${userId}`,
      this.cnt`SELECT COUNT(*)::int AS c FROM routines WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text = 'PendingApproval'`,
      this.cnt`SELECT COUNT(*)::int AS c FROM inspections WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text = 'PendingApproval'`,
      this.cnt`SELECT COUNT(*)::int AS c FROM bdas WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text = 'PendingApproval'`,
      this.cntSafe`SELECT COUNT(*)::int AS c FROM flix_videos WHERE org_id = ${orgId} AND status::text = 'PENDING'`,
      this.cntSafe`SELECT COUNT(*)::int AS c FROM concerns WHERE org_id = ${orgId} AND review_status = 'PENDING' AND kind::text = 'ON_DEMAND'`,
      this.cntSafe`SELECT COUNT(*)::int AS c FROM concerns WHERE org_id = ${orgId} AND review_status = 'PENDING' AND kind::text = 'PLANNED'`,
      this.cntSafe`SELECT COUNT(*)::int AS c FROM audit_definitions WHERE org_id = ${orgId} AND status::text = 'PENDING_APPROVAL'`,
    ]);

    const totalUsers = usersByStatus.reduce((s, r) => s + r.c, 0);
    const activeUsers = usersByStatus.find((r) => r.status === 'ACTIVE')?.c ?? 0;
    const invitedUsers = usersByStatus.find((r) => r.status === 'INVITED')?.c ?? 0;

    const procDraft = procByStatus.find((r) => r.status === 'DRAFT')?.c ?? 0;
    const procPending = procByStatus.find((r) => r.status === 'PENDING_APPROVAL')?.c ?? 0;
    const procPublished = procByStatus.find((r) => r.status === 'PUBLISHED')?.c ?? 0;

    const tasksOpen = tasksByStatus.find((r) => r.status === 'OPEN')?.c ?? 0;
    const tasksInProgress = tasksByStatus.find((r) => r.status === 'IN_PROGRESS')?.c ?? 0;
    const tasksSubmitted = tasksByStatus.find((r) => r.status === 'SUBMITTED_FOR_REVIEW')?.c ?? 0;
    const tasksComplete = tasksByStatus.find((r) => r.status === 'COMPLETE')?.c ?? 0;
    const tasksRedo = tasksByStatus.find((r) => r.status === 'REDO_REQUIRED')?.c ?? 0;
    const totalTasks = tasksByStatus.reduce((s, r) => s + r.c, 0);

    // Task trend: created vs completed per week (last 12 weeks)
    const taskTrend = await this.core.$queryRaw<{ week: Date; created: number; completed: number }[]>`
      SELECT date_trunc('week', t.d)::date AS week,
        SUM(CASE WHEN t.kind = 'created' THEN 1 ELSE 0 END)::int AS created,
        SUM(CASE WHEN t.kind = 'completed' THEN 1 ELSE 0 END)::int AS completed
      FROM (
        SELECT "createdAt" AS d, 'created' AS kind FROM "Activity" WHERE "orgId" = ${orgId} AND "createdAt" >= NOW() - INTERVAL '12 weeks'
        UNION ALL
        SELECT "completedAt" AS d, 'completed' AS kind FROM "Activity" WHERE "orgId" = ${orgId} AND "completedAt" IS NOT NULL AND "completedAt" >= NOW() - INTERVAL '12 weeks'
      ) t GROUP BY date_trunc('week', t.d) ORDER BY week
    `;

    // Items requiring attention: overdue or critical
    const attentionItems = await this.core.$queryRaw<{
      id: string; title: string; module: string; owner: string | null; due: Date | null; status: string;
    }[]>`
      (SELECT id, title, 'Task' AS module, "assignedToName" AS owner, "dueDate" AS due, status::text
       FROM "Activity" WHERE "orgId" = ${orgId} AND status::text IN ('OPEN','IN_PROGRESS')
       AND "dueDate" IS NOT NULL AND "dueDate" < NOW()
       ORDER BY "dueDate" ASC LIMIT 4)
      UNION ALL
      (SELECT id, title, 'Task' AS module, "assignedToName" AS owner, "dueDate" AS due, status::text
       FROM "Activity" WHERE "orgId" = ${orgId} AND status::text IN ('OPEN','IN_PROGRESS')
       AND ("dueDate" IS NULL OR "dueDate" >= NOW())
       ORDER BY "createdAt" DESC LIMIT 4)
      LIMIT 6
    `;

    // People: active users with roles
    const people = await this.core.$queryRaw<{
      id: string; email: string; first_name: string | null; last_name: string | null; status: string; role: string;
    }[]>`
      SELECT u.id, u.email, u.first_name, u.last_name, u.status::text, r.role::text
      FROM users u JOIN role_assignments r ON r.user_id = u.id
      WHERE u.org_id = ${orgId} AND u.status = 'ACTIVE'
      ORDER BY r.role ASC, u.email ASC LIMIT 6
    `;

    return {
        role: 'supervisor',
        orgName: orgRow[0]?.name ?? orgId,
        kpis: {
          procedures: procDraft + procPending + procPublished,
          activities: totalTasks,
          pendingApprovals: reviewableCount + procPending + routinePending + inspectionPending + bdaPending + flixPending + concernPending + plannedAuditPending + auditDefPending,
          assets: 0,
        },
        users: {
          total: totalUsers,
          active: activeUsers,
          invited: invitedUsers,
          byRole: Object.fromEntries(usersByRole.map((r) => [r.role, r.c])),
        },
        content: {
          procedures: { draft: procDraft, pendingApproval: procPending, published: procPublished },
          tasks: { open: tasksOpen, inProgress: tasksInProgress, submitted: reviewableCount, complete: tasksComplete, redo: tasksRedo, total: totalTasks },
        },
        recentActivities: recentActivities.map((a) => ({
          id: a.id,
          title: a.title,
          status: a.status,
          assignedTo: a.assignedToName,
          createdAt: a.createdAt.toISOString(),
        })),
        taskTrend: taskTrend.map((t) => ({ week: t.week.toISOString().slice(0, 10), created: t.created, completed: t.completed })),
        attentionItems: attentionItems.map((i) => ({
          id: i.id, title: i.title, module: i.module, owner: i.owner, due: i.due?.toISOString() ?? null, status: i.status,
        })),
        people: people.map((p) => ({
          id: p.id,
          name: p.first_name ? `${p.first_name} ${p.last_name ?? ''}`.trim() : p.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
          email: p.email,
          role: p.role,
          status: p.status,
        })),
      };
  }

  private async cnt(strings: TemplateStringsArray, ...values: unknown[]): Promise<number> {
    const rows = await this.core.$queryRaw<CountRow[]>(strings, ...values);
    return rows[0]?.c ?? 0;
  }

  private async cntSafe(strings: TemplateStringsArray, ...values: unknown[]): Promise<number> {
    try { return await this.cnt(strings, ...values); } catch { return 0; }
  }
}
