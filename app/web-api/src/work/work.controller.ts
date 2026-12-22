import { Body, Controller, Get, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { Roles } from '../auth/decorators';
import { ApiError } from '../common/api-error';
import { CorePrisma } from '../prisma/core-prisma.service';
import { ApiServiceClient } from '../gateway/api-service-client';
import { BlobSASPermissions, BlobServiceClient, generateBlobSASQueryParameters, StorageSharedKeyCredential } from '@azure/storage-blob';

function signImageUrls(urls: string[]): string[] {
  const connStr = process.env.AZURE_STORAGE_CONNECTION_STRING;
  const container = process.env.AZURE_STORAGE_CONTAINER_NAME ?? 'media';
  if (!connStr) return urls;
  try {
    const svc = BlobServiceClient.fromConnectionString(connStr);
    const cred = svc.credential as StorageSharedKeyCredential;
    const expiresOn = new Date(Date.now() + 60 * 60 * 1000);
    return urls.map((url) => {
      if (!url) return url;
      const match = url.match(/\/media\/([^?]+)/);
      if (!match) return url;
      const blobName = match[1];
      const sas = generateBlobSASQueryParameters({ containerName: container, blobName, permissions: BlobSASPermissions.parse('r'), expiresOn }, cred).toString();
      return `${url}?${sas}`;
    });
  } catch { return urls; }
}

interface LookupRow {
  id: string; title: string; status: string; category: string | null;
  assigned_asset_id: string | null; updated_at: Date; created_by: string | null; version: string | null;
}
interface ActivityRow {
  id: string; title: string; description: string | null; status: string;
  assignedToName: string | null; dueDate: Date | null; assetFullPath: string | null;
  type: string | null; createdAt: Date; updatedAt: Date;
}
interface CountRow { c: number }

function visibleProcedureStatuses(role: string): string[] {
  if (role === 'OPERATOR') return ['PUBLISHED'];
  return ['PUBLISHED', 'PENDING_APPROVAL'];
}

function visibleContentStatuses(role: string): string[] {
  if (role === 'OPERATOR') return ['Published'];
  return ['Published', 'PendingApproval'];
}

@Controller()
export class WorkController {
  constructor(private readonly core: CorePrisma, private readonly api: ApiServiceClient) {}

  // ── Read-only endpoints (ADR-015 §2: web-api reads core DB) ──────────

  @Get('activities/lookup')
  async lookup(@Req() req: Request, @Query('type') type: string) {
    const { orgId, role } = req.auth!;
    const upper = (type ?? '').toUpperCase();
    const procStatuses = visibleProcedureStatuses(role);
    const contentStatuses = visibleContentStatuses(role);

    if (upper === 'PROCEDURE' || upper === 'GUIDE') {
      const items = await this.core.$queryRaw<LookupRow[]>`
        SELECT id, title, status::text, category::text, assigned_asset_id, updated_at, created_by, version,
          template_mode::text
        FROM procedures WHERE org_id = ${orgId} AND archived_at IS NULL
          AND (template_mode IS NULL OR template_mode::text IN ('PROCEDURE', 'GUIDE'))
          AND status::text = ANY(${procStatuses})
        ORDER BY updated_at DESC
      `;
      return {
        data: items.map((p: any) => ({
          id: p.id, templateId: p.id, title: p.title,
          type: p.template_mode === 'GUIDE' ? 'GUIDE' : 'PROCEDURE',
          status: p.status, category: p.category, assetName: null,
          updatedAt: p.updated_at.toISOString(), createdByName: p.created_by ?? 'Unknown', version: p.version,
        })),
        meta: { total: items.length },
      };
    }

    if (upper === 'ROUTINE') {
      const items = await this.core.$queryRaw<LookupRow[]>`
        SELECT id, title, content_status::text AS status, category::text, assigned_asset_id, updated_at, created_by, NULL AS version
        FROM routines WHERE org_id = ${orgId} AND deleted_at IS NULL
          AND status::text = 'Active'
          AND content_status::text = ANY(${contentStatuses})
        ORDER BY updated_at DESC
      `;
      return {
        data: items.map((r) => ({
          id: r.id, templateId: r.id, title: r.title, type: 'ROUTINE',
          status: r.status, category: r.category, assetName: null,
          updatedAt: r.updated_at.toISOString(), createdByName: r.created_by ?? 'Unknown', version: null,
        })),
        meta: { total: items.length },
      };
    }

    if (upper === 'INSPECTION') {
      const items = await this.core.$queryRaw<LookupRow[]>`
        SELECT id, title, content_status::text AS status, category::text, assigned_asset_id, updated_at, created_by, NULL AS version
        FROM inspections WHERE org_id = ${orgId} AND deleted_at IS NULL
          AND content_status::text = ANY(${contentStatuses})
        ORDER BY updated_at DESC
      `;
      return {
        data: items.map((i) => ({
          id: i.id, templateId: i.id, title: i.title, type: 'INSPECTION',
          status: i.status, category: i.category, assetName: null,
          updatedAt: i.updated_at.toISOString(), createdByName: i.created_by ?? 'Unknown', version: null,
        })),
        meta: { total: items.length },
      };
    }

    if (upper === 'BDA') {
      const items = await this.core.$queryRaw<LookupRow[]>`
        SELECT id, title, content_status::text AS status, category::text, assigned_asset_id, updated_at, created_by, NULL AS version
        FROM bdas WHERE org_id = ${orgId} AND deleted_at IS NULL
          AND content_status::text = ANY(${contentStatuses})
        ORDER BY updated_at DESC
      `;
      return {
        data: items.map((b) => ({
          id: b.id, templateId: b.id, title: b.title, type: 'BDA',
          status: b.status, category: b.category, assetName: null,
          updatedAt: b.updated_at.toISOString(), createdByName: b.created_by ?? 'Unknown', version: null,
        })),
        meta: { total: items.length },
      };
    }

    return { data: [], meta: { total: 0 } };
  }

  @Get('activities')
  async activities(@Req() req: Request, @Query('limit') limit?: string, @Query('after') after?: string) {
    const { orgId, userId, role } = req.auth!;
    const take = Math.min(Number(limit) || 200, 500);
    const isOperator = role === 'OPERATOR';
    const isDispatch = ['ORG_ADMIN', 'MANAGER', 'SUPERVISOR'].includes(role);

    const items = after
      ? await this.core.$queryRaw<ActivityRow[]>`
          SELECT id, title, description, status::text, "assignedToName", "dueDate", "assetFullPath", activity_type::text as type, "createdAt", "updatedAt"
          FROM "Activity" WHERE "orgId" = ${orgId}
          AND "createdAt" < ${new Date(after)}
          AND (
            ${isOperator} AND "assignedTo" = ${userId}
            OR ${isDispatch} AND (
              "createdBy" = ${userId}
              OR status::text = 'SUBMITTED_FOR_REVIEW' AND ("assignedTo" IS NULL OR "assignedTo" != ${userId})
            )
            OR ${!isOperator && !isDispatch}
          )
          ORDER BY "createdAt" DESC LIMIT ${take + 1}
        `
      : await this.core.$queryRaw<ActivityRow[]>`
          SELECT id, title, description, status::text, "assignedToName", "dueDate", "assetFullPath", activity_type::text as type, "createdAt", "updatedAt"
          FROM "Activity" WHERE "orgId" = ${orgId}
          AND (
            ${isOperator} AND "assignedTo" = ${userId}
            OR ${isDispatch} AND (
              "createdBy" = ${userId}
              OR status::text = 'SUBMITTED_FOR_REVIEW' AND ("assignedTo" IS NULL OR "assignedTo" != ${userId})
            )
            OR ${!isOperator && !isDispatch}
          )
          ORDER BY "createdAt" DESC LIMIT ${take + 1}
        `;

    const hasMore = items.length > take;
    const page = hasMore ? items.slice(0, take) : items;
    const nextCursor = hasMore ? page[page.length - 1].createdAt.toISOString() : null;

    return {
      data: page.map((a) => ({
        id: a.id, title: a.title, description: a.description, status: a.status,
        assignedToName: a.assignedToName, dueDate: a.dueDate?.toISOString() ?? null,
        assetFullPath: a.assetFullPath, type: a.type, createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString(),
      })),
      nextCursor,
    };
  }

  @Get('audits')
  async audits(@Req() req: Request, @Query('page') pageStr?: string, @Query('limit') limitStr?: string) {
    const { orgId } = req.auth!;
    const page = Math.max(Number(pageStr) || 1, 1);
    const limit = Math.min(Math.max(Number(limitStr) || 50, 1), 100);
    const skip = (page - 1) * limit;

    const totalRows = await this.core.$queryRaw<CountRow[]>`SELECT COUNT(*)::int AS c FROM audit_definitions WHERE org_id = ${orgId}`;
    const total = totalRows[0]?.c ?? 0;
    const items = await this.core.$queryRaw<{ id: string; title: string; created_at: Date; updated_at: Date }[]>`
      SELECT id, title, created_at, updated_at FROM audit_definitions WHERE org_id = ${orgId} ORDER BY created_at DESC OFFSET ${skip} LIMIT ${limit}
    `;

    return {
      total, page, limit,
      data: items.map((a) => ({
        id: a.id, title: a.title, status: 'PUBLISHED',
        createdAt: a.created_at.toISOString(), updatedAt: a.updated_at.toISOString(),
      })),
    };
  }

  @Get('procedures/:id')
  async procedureDetail(@Req() req: Request, @Param('id') id: string) {
    const { orgId } = req.auth!;
    const procs = await this.core.$queryRaw<any[]>`
      SELECT id, title, description, category::text, status::text, tags, template_mode, frequency,
             ar_enabled, version, area_id, line_id, assigned_asset_id, image_url,
             signature_required, before_after_required, steps_numbered, ai_assisted,
             created_by, created_at, updated_at, updated_by, published_at, archived_at,
             reviewed_by, reviewed_at, submitted_at, rejection_reason, duplicated_from_id,
             published_by_id, guide_chat_id, ai_job_id, category_unconfirmed, custom_fields
      FROM procedures WHERE id = ${id} AND org_id = ${orgId}
    `;
    if (procs.length === 0) throw new ApiError(404, 'NOT_FOUND', 'Procedure not found.');
    const p = procs[0];

    const steps = await this.core.$queryRaw<any[]>`
      SELECT id, "order", type::text, title, description, media_url, is_safety_step, warning_text,
             is_counted, checklist_items, ai_generated, section_title, section_order,
             requires_evidence, reference_image_urls
      FROM procedure_steps WHERE procedure_id = ${id} ORDER BY section_order ASC, "order" ASC
    `;

    const assignments = await this.core.$queryRaw<any[]>`
      SELECT pa.id, pa.asset_id, pa.assigned_by, pa.assigned_at
      FROM procedure_assignments pa WHERE pa.procedure_id = ${id}
    `;

    const userIds = [p.created_by, p.updated_by, p.reviewed_by, p.published_by_id, ...assignments.map((a: any) => a.assigned_by)].filter(Boolean);
    const users = userIds.length > 0
      ? await this.core.$queryRaw<{ id: string; email: string; first_name: string | null; last_name: string | null }[]>`
          SELECT id, email, first_name, last_name FROM users WHERE id = ANY(${userIds}) AND org_id = ${orgId}
        `
      : [];
    const nameOf = (uid: string | null) => {
      if (!uid) return null;
      const u = users.find((u) => u.id === uid);
      if (!u) return uid;
      return u.first_name ? `${u.first_name} ${u.last_name ?? ''}`.trim() : u.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
    };

    return {
      id: p.id, title: p.title, description: p.description, category: p.category, status: p.status,
      tags: p.tags ?? [], version: p.version, frequency: p.frequency, templateMode: p.template_mode,
      arEnabled: p.ar_enabled, assignedAssetId: p.assigned_asset_id, imageUrl: p.image_url ?? [],
      signatureRequired: p.signature_required, beforeAfterRequired: p.before_after_required,
      stepsNumbered: p.steps_numbered, aiAssisted: p.ai_assisted,
      createdBy: nameOf(p.created_by), createdAt: p.created_at?.toISOString(),
      updatedBy: nameOf(p.updated_by), updatedAt: p.updated_at?.toISOString(),
      publishedBy: nameOf(p.published_by_id), publishedAt: p.published_at?.toISOString(),
      reviewedBy: nameOf(p.reviewed_by), reviewedAt: p.reviewed_at?.toISOString(),
      submittedAt: p.submitted_at?.toISOString(), rejectionReason: p.rejection_reason,
      archivedAt: p.archived_at?.toISOString(), duplicatedFromId: p.duplicated_from_id,
      customFields: p.custom_fields,
      steps: steps.map((s: any) => ({
        id: s.id, order: s.order, type: s.type, title: s.title, description: s.description,
        mediaUrl: s.media_url, isSafetyStep: s.is_safety_step, warningText: s.warning_text,
        isCounted: s.is_counted, checklistItems: s.checklist_items ?? [],
        aiGenerated: s.ai_generated, sectionTitle: s.section_title, sectionOrder: s.section_order,
        requiresEvidence: s.requires_evidence, referenceImageUrls: s.reference_image_urls ?? [],
      })),
      assignments: assignments.map((a: any) => ({
        id: a.id, assetId: a.asset_id, assignedBy: nameOf(a.assigned_by),
        assignedAt: a.assigned_at?.toISOString(),
      })),
      linkedTasks: await this.getLinkedTasks(id),
      executionRuns: await this.getExecutionRuns(id, nameOf),
    };
  }

  private async getLinkedTasks(procedureId: string) {
    const tasks = await this.core.$queryRaw<any[]>`
      SELECT a.id, a.title, a.status::text, a."assignedToName", a."createdAt", a."completedAt"
      FROM activity_procedures ap
      JOIN "Activity" a ON a.id = ap.activity_id
      WHERE ap.source_template_id = ${procedureId}
      ORDER BY a."createdAt" DESC LIMIT 10
    `;
    return tasks.map((t: any) => ({
      id: t.id, title: t.title, status: t.status, assignedTo: t.assignedToName,
      createdAt: t.createdAt?.toISOString(), completedAt: t.completedAt?.toISOString(),
    }));
  }

  private async getExecutionRuns(procedureId: string, nameOf: (uid: string | null) => string | null) {
    const runs = await this.core.$queryRaw<any[]>`
      SELECT pr.id, pr.status::text, pr.started_at, pr.completed_at, pr.started_by, pr.holder_id,
             pr.occurrence, pr.current_step_index, pr.signature_method::text,
             pr.signature_base64,
             pr.before_media_id IS NOT NULL AS has_before_photo,
             pr.after_media_id IS NOT NULL AS has_after_photo,
             pr.review_status::text, pr.reviewed_by, pr.reviewed_at,
             pr.review_rejection_reason
      FROM procedure_runs pr
      WHERE pr.procedure_id = ${procedureId}
      ORDER BY pr.started_at DESC LIMIT 10
    `;
    return runs.map((r: any) => ({
      id: r.id, status: r.status, occurrence: r.occurrence,
      startedAt: r.started_at?.toISOString(), completedAt: r.completed_at?.toISOString(),
      startedBy: nameOf(r.started_by), holder: nameOf(r.holder_id),
      currentStepIndex: r.current_step_index,
      signatureBase64: r.signature_base64 ?? null, signatureMethod: r.signature_method,
      hasBeforePhoto: r.has_before_photo, hasAfterPhoto: r.has_after_photo,
      reviewStatus: r.review_status, reviewedBy: nameOf(r.reviewed_by),
      reviewedAt: r.reviewed_at?.toISOString(), rejectionReason: r.review_rejection_reason,
    }));
  }

  @Get('routines/:id')
  async routineDetail(@Req() req: Request, @Param('id') id: string) {
    const { orgId } = req.auth!;
    const rows = await this.core.$queryRaw<any[]>`
      SELECT id, title, description, status::text, category::text, frequency::text,
             content_status::text, icon, tags, image_url, signature_required,
             assigned_asset_id, recurrence_rule, custom_frequency_days, custom_fields,
             created_by, created_at, updated_at, published_at, archived_at,
             reviewed_by, reviewed_at, rejection_reason, updated_by
      FROM routines WHERE id = ${id} AND org_id = ${orgId} AND deleted_at IS NULL
    `;
    if (rows.length === 0) throw new ApiError(404, 'NOT_FOUND', 'Routine not found.');
    const r = rows[0];

    const linkedProcs = await this.core.$queryRaw<any[]>`
      SELECT rp.sort_order, rp.source_template_type::text,
             p.id, p.title, p.status::text as status, p.category::text as category
      FROM routine_procedures rp
      LEFT JOIN procedures p ON p.id = rp.source_template_id
      WHERE rp.routine_id = ${id}
      ORDER BY rp.sort_order
    `;

    const linkedTasks = await this.core.$queryRaw<any[]>`
      SELECT a.id, a.title, a.status::text, a."assignedToName", a."createdAt", a."completedAt"
      FROM activity_procedures ap
      JOIN "Activity" a ON a.id = ap.activity_id
      WHERE ap.source_template_id = ${id}
      ORDER BY a."createdAt" DESC LIMIT 20
    `;

    const userIds = [r.created_by, r.updated_by, r.reviewed_by].filter(Boolean);
    const users = userIds.length > 0
      ? await this.core.$queryRaw<{ id: string; email: string; first_name: string | null; last_name: string | null }[]>`
          SELECT id, email, first_name, last_name FROM users WHERE id = ANY(${userIds}) AND org_id = ${orgId}
        `
      : [];
    const nameOf = (uid: string | null) => {
      if (!uid) return null;
      const u = users.find((u) => u.id === uid);
      if (!u) return uid;
      return u.first_name ? `${u.first_name} ${u.last_name ?? ''}`.trim() : u.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
    };

    return {
      id: r.id, title: r.title, description: r.description,
      status: r.status, contentStatus: r.content_status, category: r.category,
      frequency: r.frequency, customFrequencyDays: r.custom_frequency_days,
      icon: r.icon, tags: r.tags ?? [], imageUrl: r.image_url ?? [],
      signatureRequired: r.signature_required, assignedAssetId: r.assigned_asset_id,
      recurrenceRule: r.recurrence_rule, customFields: r.custom_fields,
      createdBy: nameOf(r.created_by), createdAt: r.created_at?.toISOString(),
      updatedBy: nameOf(r.updated_by), updatedAt: r.updated_at?.toISOString(),
      publishedAt: r.published_at?.toISOString(), archivedAt: r.archived_at?.toISOString(),
      reviewedBy: nameOf(r.reviewed_by), reviewedAt: r.reviewed_at?.toISOString(),
      rejectionReason: r.rejection_reason,
      linkedProcedures: linkedProcs.map((p: any) => ({
        id: p.id, title: p.title, status: p.status, category: p.category,
        type: p.source_template_type, sortOrder: p.sort_order,
      })),
      linkedTasks: linkedTasks.map((t: any) => ({
        id: t.id, title: t.title, status: t.status, assignedTo: t.assignedToName,
        createdAt: t.createdAt?.toISOString(), completedAt: t.completedAt?.toISOString(),
      })),
    };
  }

  @Get('activities/counts')
  async activityCounts(@Req() req: Request) {
    const { orgId, userId } = req.auth!;
    const rows = await this.core.$queryRaw<{ status: string; c: number }[]>`
      SELECT status::text, COUNT(*)::int as c
      FROM "Activity" WHERE "orgId" = ${orgId}
      AND (
        "createdBy" = ${userId}
        OR status::text = 'SUBMITTED_FOR_REVIEW' AND ("assignedTo" IS NULL OR "assignedTo" != ${userId})
      )
      GROUP BY status
    `;
    const byStatus: Record<string, number> = {};
    rows.forEach((r) => { byStatus[r.status] = r.c; });
    return {
      assigned: (byStatus.OPEN ?? 0) + (byStatus.IN_PROGRESS ?? 0) + (byStatus.REDO_REQUIRED ?? 0),
      inReview: byStatus.SUBMITTED_FOR_REVIEW ?? 0,
      completed: byStatus.COMPLETE ?? 0,
      drafts: byStatus.DRAFT ?? 0,
      cancelled: byStatus.CANCELLED ?? 0,
    };
  }

  @Get('activities/:id/detail')
  async taskDetail(@Req() req: Request, @Param('id') id: string) {
    const { orgId } = req.auth!;
    const rows = await this.core.$queryRaw<any[]>`
      SELECT id, title, description, status::text, activity_type::text as type,
        dispatch_kind::text, "assignedTo", "assignedToName", "linkedAssetId", "assetFullPath",
        "dueDate", "createdAt", "updatedAt", "completedAt", "createdBy",
        submitted_at, submitted_complete, submitted_outstanding_count, submission_intent::text,
        "validationStatus"::text, "validatorUserId", "validatedAt", "validationComment",
        start_date, end_date, custom_fields
      FROM "Activity" WHERE id = ${id} AND "orgId" = ${orgId}
    `;
    if (rows.length === 0) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
    const t = rows[0];

    const items = await this.core.$queryRaw<any[]>`
      SELECT ap.id, ap.source_template_id, ap.source_template_type::text, ap.sort_order,
        ap.status::text, ap.completed_at, ap.completed_by,
        ap.review_status::text, ap.assigned_to, ap.assigned_to_name,
        ap.inspection_outcome, ap.failed_step_count,
        p.title as procedure_title, p.category::text as procedure_category
      FROM activity_procedures ap
      LEFT JOIN procedures p ON p.id = ap.source_template_id
      WHERE ap.activity_id = ${id} ORDER BY ap.sort_order
    `;

    const turns = await this.core.$queryRaw<any[]>`
      SELECT aa.user_id, aa.user_name, aa.source::text, aa.assigned_by, aa.started_at, aa.ended_at
      FROM activity_assignments aa WHERE aa.activity_id = ${id} ORDER BY aa.started_at
    `;

    const events = await this.core.$queryRaw<any[]>`
      SELECT ae.type::text, ae.from_status::text, ae.to_status::text, ae.note, ae.actor_id, ae.occurred_at
      FROM activity_events ae WHERE ae.activity_id = ${id} ORDER BY ae.occurred_at
    `;

    const covers = await this.core.$queryRaw<any[]>`
      SELECT cover_user_name, start_date, end_date, cancelled_at
      FROM activity_covers WHERE activity_id = ${id} ORDER BY start_date
    `;

    const userIds = [t.createdBy, t.assignedTo, t.validatorUserId, ...turns.map((tr: any) => tr.assigned_by), ...items.map((i: any) => i.completed_by)].filter(Boolean);
    const users = userIds.length > 0
      ? await this.core.$queryRaw<any[]>`SELECT id, email, first_name, last_name FROM users WHERE id = ANY(${[...new Set(userIds)]}) AND org_id = ${orgId}`
      : [];
    const nameOf = (uid: string | null) => {
      if (!uid) return null;
      const u = users.find((u: any) => u.id === uid);
      if (!u) return uid;
      return u.first_name ? `${u.first_name} ${u.last_name ?? ''}`.trim() : u.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
    };

    return {
      id: t.id, title: t.title, description: t.description,
      status: t.status, type: t.type, dispatchKind: t.dispatch_kind,
      assignedTo: t.assignedTo, assignedToName: t.assignedToName,
      linkedAssetId: t.linkedAssetId, assetFullPath: t.assetFullPath,
      dueDate: t.dueDate?.toISOString() ?? null,
      createdBy: nameOf(t.createdBy), createdAt: t.createdAt?.toISOString(),
      updatedAt: t.updatedAt?.toISOString(), completedAt: t.completedAt?.toISOString() ?? null,
      submittedAt: t.submitted_at?.toISOString() ?? null,
      submittedComplete: t.submitted_complete, submittedOutstandingCount: t.submitted_outstanding_count,
      submissionIntent: t.submission_intent,
      validationStatus: t.validationStatus, validatorName: nameOf(t.validatorUserId),
      validatedAt: t.validatedAt?.toISOString() ?? null, validationComment: t.validationComment,
      redoCount: events.filter((e: any) => e.to_status === 'REDO_REQUIRED').length,
      startDate: t.start_date?.toISOString() ?? null, endDate: t.end_date?.toISOString() ?? null,
      customFields: t.custom_fields,
      items: items.map((i: any) => ({
        id: i.id, templateId: i.source_template_id, templateType: i.source_template_type,
        sortOrder: i.sort_order, status: i.status,
        completedAt: i.completed_at?.toISOString() ?? null, completedBy: nameOf(i.completed_by),
        reviewStatus: i.review_status, assignedTo: i.assigned_to_name,
        procedureTitle: i.procedure_title, procedureCategory: i.procedure_category,
        inspectionOutcome: i.inspection_outcome, failedStepCount: i.failed_step_count,
      })),
      assignments: turns.map((tr: any) => ({
        userName: tr.user_name, source: tr.source, assignedBy: nameOf(tr.assigned_by),
        startedAt: tr.started_at?.toISOString(), endedAt: tr.ended_at?.toISOString() ?? null,
      })),
      events: events.map((e: any) => ({
        type: e.type, fromStatus: e.from_status, toStatus: e.to_status,
        note: e.note, actorName: nameOf(e.actor_id), occurredAt: e.occurred_at?.toISOString(),
      })),
      covers: covers.map((c: any) => ({
        coverName: c.cover_user_name,
        startDate: c.start_date?.toISOString() ?? null, endDate: c.end_date?.toISOString() ?? null,
        cancelled: !!c.cancelled_at,
      })),
    };
  }

  @Get('activities/assignable-users')
  async assignableUsers(@Req() req: Request) {
    const { orgId } = req.auth!;
    const users = await this.core.$queryRaw<any[]>`
      SELECT u.id, u.email, u.first_name, u.last_name, u.status::text,
             ra.role::text
      FROM users u
      LEFT JOIN role_assignments ra ON ra.user_id = u.id
      WHERE u.org_id = ${orgId} AND u.status::text = 'ACTIVE'
      ORDER BY u.email
    `;
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.first_name ? `${u.first_name} ${u.last_name ?? ''}`.trim() : u.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
      role: u.role,
    }));
  }

  @Get('activities/assets')
  async assetsForTask(@Req() req: Request) {
    const { orgId } = req.auth!;
    const nodes = await this.core.$queryRaw<any[]>`
      SELECT id, name, tag_id, node_kind, "parentId"
      FROM "HierarchyNode"
      WHERE "orgId" = ${orgId} AND deleted_at IS NULL
      ORDER BY node_kind, name
    `;
    return nodes.map((n) => ({ id: n.id, name: n.name, tagId: n.tag_id, type: n.node_kind, parentId: n.parentId }));
  }

  @Get('activities/procedures-for-task')
  async proceduresForTask(@Req() req: Request) {
    const { orgId } = req.auth!;
    const procs = await this.core.$queryRaw<any[]>`
      SELECT p.id, p.title, p.status::text, p.category::text, p.assigned_asset_id, p.version, p.created_at,
             p.image_url, p.description,
             (SELECT COUNT(*)::int FROM procedure_steps ps WHERE ps.procedure_id = p.id) AS step_count
      FROM procedures p WHERE p.org_id = ${orgId} AND p.status::text = 'PUBLISHED' AND p.archived_at IS NULL
      ORDER BY p.title
    `;
    return procs.map((p) => ({
      id: p.id, title: p.title, status: p.status, category: p.category,
      assetId: p.assigned_asset_id, version: p.version,
      stepCount: p.step_count ?? 0,
      updatedAt: p.created_at?.toISOString() ?? null,
      imageUrl: signImageUrls(p.image_url ?? []),
      description: p.description ?? null,
    }));
  }

  @Get('activities/drafts')
  async drafts(@Req() req: Request) {
    const { orgId } = req.auth!;
    const items = await this.core.$queryRaw<any[]>`
      SELECT id, title, description, status::text, "assignedToName", "dueDate", "assetFullPath",
             activity_type::text as type, "linkedAssetId", "assignedTo", "createdAt", "updatedAt"
      FROM "Activity" WHERE "orgId" = ${orgId} AND status::text = 'DRAFT'
      ORDER BY "createdAt" DESC
    `;
    return {
      data: items.map((a: any) => ({
        id: a.id, title: a.title, description: a.description, status: a.status,
        type: a.type, assignedTo: a.assignedTo, assignedToName: a.assignedToName,
        linkedAssetId: a.linkedAssetId, assetFullPath: a.assetFullPath,
        dueDate: a.dueDate?.toISOString() ?? null,
        createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString(),
      })),
    };
  }

  @Get('activities/my-tasks')
  async myTasks(@Req() req: Request) {
    const { orgId, userId } = req.auth!;
    const items = await this.core.$queryRaw<any[]>`
      SELECT a.id, a.title, a.status::text, a.activity_type::text as type,
        a."assignedToName", a."assetFullPath", a."dueDate", a."createdBy", a."createdAt"
      FROM "Activity" a
      WHERE a."orgId" = ${orgId} AND a."assignedTo" = ${userId} AND a."createdBy" != ${userId}
      ORDER BY a."createdAt" DESC
    `;
    const creatorIds = [...new Set(items.map((a: any) => a.createdBy).filter(Boolean))];
    const creators = creatorIds.length > 0
      ? await this.core.$queryRaw<any[]>`SELECT id, email, first_name, last_name FROM users WHERE id = ANY(${creatorIds}) AND org_id = ${orgId}`
      : [];
    const nameOf = (uid: string | null) => {
      if (!uid) return null;
      const u = creators.find((u: any) => u.id === uid);
      if (!u) return uid;
      return u.first_name ? `${u.first_name} ${u.last_name ?? ''}`.trim() : u.email.split('@')[0];
    };
    return {
      data: items.map((a: any) => ({
        id: a.id, title: a.title, status: a.status, type: a.type,
        assignedToName: a.assignedToName, assetFullPath: a.assetFullPath,
        dueDate: a.dueDate?.toISOString() ?? null,
        createdByName: nameOf(a.createdBy),
        createdAt: a.createdAt.toISOString(),
      })),
    };
  }

  @Get('activities/:activityId/items/:itemId/run')
  async itemRunDetail(@Req() req: Request, @Param('activityId') activityId: string, @Param('itemId') itemId: string) {
    const { orgId } = req.auth!;
    const actCheck = await this.core.$queryRaw<any[]>`SELECT 1 FROM "Activity" WHERE id = ${activityId} AND "orgId" = ${orgId}`;
    if (actCheck.length === 0) throw new ApiError(404, 'NOT_FOUND', 'Activity not found.');

    const runs = await this.core.$queryRaw<any[]>`
      SELECT pr.id, pr.status::text, pr.started_at, pr.completed_at,
        pr.signature_base64, pr.signature_method::text,
        pr.holder_id, pr.started_by,
        (SELECT COUNT(*) FROM procedure_run_step_responses r WHERE r.run_id = pr.id AND r.superseded_at IS NULL) as total_steps,
        (SELECT COUNT(*) FROM procedure_run_step_responses r WHERE r.run_id = pr.id AND r.superseded_at IS NULL AND r.completed = true) as completed_steps
      FROM procedure_runs pr
      JOIN activity_procedures ap ON ap.id = pr.activity_procedure_id
      WHERE pr.activity_procedure_id = ${itemId} AND ap.activity_id = ${activityId}
      ORDER BY pr.started_at DESC LIMIT 1
    `;
    if (runs.length === 0) return { run: null, steps: [] };
    const run = runs[0];

    const userIds = [run.holder_id, run.started_by].filter(Boolean);
    const users = userIds.length > 0
      ? await this.core.$queryRaw<any[]>`SELECT id, email, first_name, last_name FROM users WHERE id = ANY(${[...new Set(userIds)]}) AND org_id = ${orgId}`
      : [];
    const nameOf = (uid: string | null) => {
      if (!uid) return null;
      const u = users.find((u: any) => u.id === uid);
      if (!u) return uid;
      return u.first_name ? `${u.first_name} ${u.last_name ?? ''}`.trim() : u.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
    };

    const steps = await this.core.$queryRaw<any[]>`
      SELECT r.step_id, r.step_title, r.value, r.fail_reason, r.completed,
        r.recorded_by, r.recorded_at, r.result::text, r.checked_items,
        r.step_checklist_items, r.criterion_kind, r.criterion_expected,
        r.criterion_min, r.criterion_max, r.criterion_unit
      FROM procedure_run_step_responses r
      WHERE r.run_id = ${run.id} AND r.superseded_at IS NULL
      ORDER BY r.recorded_at
    `;

    const stepUserIds = [...new Set(steps.map((s: any) => s.recorded_by).filter(Boolean))];
    const stepUsers = stepUserIds.length > 0
      ? await this.core.$queryRaw<any[]>`SELECT id, email, first_name, last_name FROM users WHERE id = ANY(${stepUserIds}) AND org_id = ${orgId}`
      : [];
    const stepNameOf = (uid: string | null) => {
      if (!uid) return null;
      const u = stepUsers.find((u: any) => u.id === uid);
      if (!u) return uid;
      return u.first_name ? `${u.first_name} ${u.last_name ?? ''}`.trim() : u.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
    };

    return {
      run: {
        id: run.id, status: run.status,
        startedAt: run.started_at?.toISOString(), completedAt: run.completed_at?.toISOString(),
        signatureBase64: run.signature_base64, signatureMethod: run.signature_method,
        holderName: nameOf(run.holder_id), startedByName: nameOf(run.started_by),
        totalSteps: Number(run.total_steps), completedSteps: Number(run.completed_steps),
      },
      steps: steps.map((s: any) => ({
        stepId: s.step_id, stepTitle: s.step_title, value: s.value,
        failReason: s.fail_reason, completed: s.completed,
        recordedBy: stepNameOf(s.recorded_by), recordedAt: s.recorded_at?.toISOString(),
        result: s.result, checkedItems: s.checked_items ?? [],
        checklistItems: s.step_checklist_items ?? [],
        criterionKind: s.criterion_kind, criterionExpected: s.criterion_expected,
        criterionMin: s.criterion_min ? Number(s.criterion_min) : null,
        criterionMax: s.criterion_max ? Number(s.criterion_max) : null,
        criterionUnit: s.criterion_unit,
      })),
    };
  }

  @Get('activities/procedures/:procedureId/steps')
  async procedureSteps(@Req() req: Request, @Param('procedureId') procedureId: string) {
    const { orgId } = req.auth!;
    const proc = await this.core.$queryRaw<any[]>`SELECT id FROM procedures WHERE id = ${procedureId} AND org_id = ${orgId}`;
    if (proc.length === 0) throw new ApiError(404, 'NOT_FOUND', 'Procedure not found.');
    const steps = await this.core.$queryRaw<any[]>`
      SELECT id, title, type::text, checklist_items, description, "order",
             is_safety_step, warning_text, is_counted, requires_evidence,
             media_url, section_title, section_order
      FROM procedure_steps WHERE procedure_id = ${procedureId}
      ORDER BY section_order ASC NULLS FIRST, "order"
    `;
    return steps.map((s: any) => ({
      id: s.id, title: s.title, stepType: s.type, checklistItems: s.checklist_items ?? [],
      description: s.description, sortOrder: s.order,
      isSafetyStep: s.is_safety_step ?? false, warningText: s.warning_text ?? null,
      isCounted: s.is_counted ?? false, requiresEvidence: s.requires_evidence ?? false,
      mediaUrl: s.media_url ?? null, sectionTitle: s.section_title ?? null,
      sectionOrder: s.section_order ?? null,
    }));
  }

  @Post('web-api/media/sign-urls')
  async signMediaUrls(@Req() req: Request, @Body() body: { urls: string[] }) {
    req.auth!;
    return { urls: signImageUrls(body.urls ?? []) };
  }

  @Post('activities/:activityId/items/:itemId/start-run')
  async startRun(@Req() req: Request, @Param('activityId') activityId: string, @Param('itemId') itemId: string, @Body() body: any) {
    const { orgId } = req.auth!;
    const item = await this.core.$queryRaw<any[]>`
      SELECT ap.source_template_id FROM activity_procedures ap
      JOIN "Activity" a ON a.id = ap.activity_id
      WHERE ap.id = ${itemId} AND ap.activity_id = ${activityId} AND a."orgId" = ${orgId}
    `;
    if (item.length === 0) throw new ApiError(404, 'NOT_FOUND', 'Activity item not found.');
    return this.api.forward(req, 'POST', `/api/v1/procedures/${encodeURIComponent(item[0].source_template_id)}/runs`, {
      assetId: body.assetId, activityProcedureId: itemId, activityId,
    });
  }

  @Put('activities/runs/:runId/steps/:stepId')
  async answerStep(@Req() req: Request, @Param('runId') runId: string, @Param('stepId') stepId: string, @Body() body: any) {
    return this.api.forward(req, 'PUT', `/api/v1/procedure-runs/${encodeURIComponent(runId)}/steps/${encodeURIComponent(stepId)}`, body);
  }

  @Post('activities/runs/:runId/complete')
  async completeRun(@Req() req: Request, @Param('runId') runId: string, @Body() body: any) {
    return this.api.forward(req, 'POST', `/api/v1/procedure-runs/${encodeURIComponent(runId)}/complete`, body);
  }

  // ── Write endpoints: forwarded to api-service (ADR-015 §2/§4) ───────

  @Post('activities')
  @Roles('ORG_ADMIN', 'MANAGER', 'SUPERVISOR')
  async createTask(@Req() req: Request, @Body() body: any) {
    return this.api.forward(req, 'POST', '/api/v1/activities', body);
  }

  @Post('activities/:id/status')
  async changeStatus(@Req() req: Request, @Param('id') id: string, @Body() body: any) {
    return this.api.forward(req, 'POST', `/api/v1/activities/${encodeURIComponent(id)}/status`, body);
  }

  @Post('activities/:id/verdict')
  @Roles('ORG_ADMIN', 'MANAGER', 'SUPERVISOR')
  async verdict(@Req() req: Request, @Param('id') id: string, @Body() body: any) {
    return this.api.forward(req, 'POST', `/api/v1/activities/${encodeURIComponent(id)}/review`, body);
  }

  @Patch('activities/:id')
  @Roles('ORG_ADMIN', 'MANAGER', 'SUPERVISOR')
  async editTask(@Req() req: Request, @Param('id') id: string, @Body() body: any) {
    return this.api.forward(req, 'PATCH', `/api/v1/activities/${encodeURIComponent(id)}`, body);
  }

  @Get('approvals')
  async approvals(
    @Req() req: Request,
    @Query('page') pageStr?: string,
    @Query('limit') limitStr?: string,
    @Query('kind') kindFilter?: string,
    @Query('type') typeFilter?: string,
    @Query('sort') sort?: string,
    @Query('search') search?: string,
  ) {
    const { orgId, userId } = req.auth!;
    const page = Math.max(Number(pageStr) || 1, 1);
    const limit = Math.min(Math.max(Number(limitStr) || 50, 1), 100);
    const skip = (page - 1) * limit;
    const hasSearch = !!search;
    const pattern = hasSearch ? `%${search}%` : '%';

    // Counts per kind (stable across tab switches)
    const [taskTypeCounts, procPending, routinePending, inspectionPending, bdaPending, flixPending, concernPending, plannedAuditPending, auditDefPending] = await Promise.all([
      this.core.$queryRaw<{ type: string; c: number }[]>`
        SELECT activity_type::text AS type, COUNT(*)::int AS c FROM "Activity"
        WHERE "orgId" = ${orgId} AND status::text = 'SUBMITTED_FOR_REVIEW' AND "assignedTo" != ${userId}
        GROUP BY activity_type
      `,
      this.cnt`SELECT COUNT(*)::int AS c FROM procedures WHERE org_id = ${orgId} AND archived_at IS NULL AND status::text = 'PENDING_APPROVAL'`,
      this.cnt`SELECT COUNT(*)::int AS c FROM routines WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text = 'PendingApproval'`,
      this.cnt`SELECT COUNT(*)::int AS c FROM inspections WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text = 'PendingApproval'`,
      this.cnt`SELECT COUNT(*)::int AS c FROM bdas WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text = 'PendingApproval'`,
      this.cntSafe`SELECT COUNT(*)::int AS c FROM flix_videos WHERE org_id = ${orgId} AND status::text = 'PENDING'`,
      this.cntSafe`SELECT COUNT(*)::int AS c FROM concerns WHERE org_id = ${orgId} AND review_status = 'PENDING' AND kind::text = 'ON_DEMAND'`,
      this.cntSafe`SELECT COUNT(*)::int AS c FROM concerns WHERE org_id = ${orgId} AND review_status = 'PENDING' AND kind::text = 'PLANNED'`,
      this.cntSafe`SELECT COUNT(*)::int AS c FROM audit_definitions WHERE org_id = ${orgId} AND status::text = 'PENDING_APPROVAL'`,
    ]);

    // Build kind counts matching mobile structure
    const tasksByType: Record<string, number> = {};
    let tasksTotal = 0;
    taskTypeCounts.forEach((r) => { tasksByType[r.type] = r.c; tasksTotal += r.c; });

    const counts: Record<string, number> = {
      all: tasksTotal + procPending + routinePending + inspectionPending + bdaPending + flixPending + concernPending + plannedAuditPending + auditDefPending,
      activity: tasksTotal,
      procedure: procPending,
      routine: routinePending,
      inspection: inspectionPending,
      bda: bdaPending,
      flix: flixPending,
      concern: concernPending,
      plannedAudit: plannedAuditPending,
      audit: auditDefPending,
    };

    // Determine which items to fetch based on kind filter
    const isTaskKind = !kindFilter || kindFilter === 'All' || kindFilter === 'activity';
    const hasActType = !!typeFilter && typeFilter !== 'All';

    let items: any[] = [];
    let total = 0;

    if (kindFilter === 'activity' || !kindFilter || kindFilter === 'All') {
      // Task approvals (activities SUBMITTED_FOR_REVIEW)
      if (!kindFilter || kindFilter === 'All' || kindFilter === 'activity') {
        const taskCountRows = await this.core.$queryRaw<CountRow[]>`
          SELECT COUNT(*)::int AS c FROM "Activity"
          WHERE "orgId" = ${orgId} AND status::text = 'SUBMITTED_FOR_REVIEW'
            AND "assignedTo" != ${userId}
            AND (${!hasActType} OR activity_type::text = ${typeFilter ?? ''})
            AND (${!hasSearch} OR title ILIKE ${pattern} OR "assignedToName" ILIKE ${pattern})
        `;
        const taskRows = await this.core.$queryRaw<any[]>`
          SELECT a.id, a.title, a.description, a.status::text, a."assignedToName", a."dueDate",
                 a."assetFullPath", a.activity_type::text as type, a."createdAt", a."updatedAt",
                 a.submitted_at,
                 (SELECT COUNT(*)::int FROM activity_procedures ap WHERE ap.activity_id = a.id) as proc_total,
                 (SELECT COUNT(*)::int FROM activity_procedures ap WHERE ap.activity_id = a.id AND ap.status::text = 'COMPLETE') as proc_done
          FROM "Activity" a
          WHERE a."orgId" = ${orgId} AND a.status::text = 'SUBMITTED_FOR_REVIEW'
            AND a."assignedTo" != ${userId}
            AND (${!hasActType} OR a.activity_type::text = ${typeFilter ?? ''})
            AND (${!hasSearch} OR a.title ILIKE ${pattern} OR a."assignedToName" ILIKE ${pattern})
          ORDER BY a."createdAt" DESC
          OFFSET ${skip} LIMIT ${limit}
        `;
        total = taskCountRows[0]?.c ?? 0;
        items = taskRows.map((a) => ({
          kind: 'activity', id: a.id, title: a.title, description: a.description, status: a.status,
          assignedToName: a.assignedToName, dueDate: a.dueDate?.toISOString() ?? null,
          assetFullPath: a.assetFullPath, type: a.type, activityType: a.type,
          createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString(),
          submittedAt: a.submitted_at?.toISOString() ?? null,
          progress: { done: Number(a.proc_done), total: Number(a.proc_total) },
        }));
      }
    }

    if (kindFilter === 'procedure') {
      const rows = await this.core.$queryRaw<any[]>`
        SELECT p.id, p.title, p.description, p.category::text, p.status::text, p.updated_at, p.created_by,
               (SELECT COUNT(*)::int FROM procedure_steps ps WHERE ps.procedure_id = p.id) AS step_count
        FROM procedures p WHERE p.org_id = ${orgId} AND p.archived_at IS NULL AND p.status::text = 'PENDING_APPROVAL'
          AND (${!hasSearch} OR p.title ILIKE ${pattern})
        ORDER BY p.updated_at DESC OFFSET ${skip} LIMIT ${limit}
      `;
      total = procPending;
      items = rows.map((p) => ({ kind: 'procedure', id: p.id, title: p.title, description: p.description, category: p.category, status: p.status, createdAt: p.updated_at?.toISOString(), stepCount: Number(p.step_count) }));
    }

    if (kindFilter === 'routine') {
      const rows = await this.core.$queryRaw<any[]>`
        SELECT id, title, description, category::text, content_status::text AS status, updated_at
        FROM routines WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text = 'PendingApproval'
          AND (${!hasSearch} OR title ILIKE ${pattern})
        ORDER BY updated_at DESC OFFSET ${skip} LIMIT ${limit}
      `;
      total = routinePending;
      items = rows.map((r) => ({ kind: 'routine', id: r.id, title: r.title, description: r.description, category: r.category, status: r.status, createdAt: r.updated_at?.toISOString() }));
    }

    if (kindFilter === 'inspection') {
      const rows = await this.core.$queryRaw<any[]>`
        SELECT id, title, description, category::text, content_status::text AS status, updated_at
        FROM inspections WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text = 'PendingApproval'
          AND (${!hasSearch} OR title ILIKE ${pattern})
        ORDER BY updated_at DESC OFFSET ${skip} LIMIT ${limit}
      `;
      total = inspectionPending;
      items = rows.map((r) => ({ kind: 'inspection', id: r.id, title: r.title, description: r.description, category: r.category, status: r.status, createdAt: r.updated_at?.toISOString() }));
    }

    if (kindFilter === 'bda') {
      const rows = await this.core.$queryRaw<any[]>`
        SELECT id, title, description, category::text, content_status::text AS status, updated_at
        FROM bdas WHERE org_id = ${orgId} AND deleted_at IS NULL AND content_status::text = 'PendingApproval'
          AND (${!hasSearch} OR title ILIKE ${pattern})
        ORDER BY updated_at DESC OFFSET ${skip} LIMIT ${limit}
      `;
      total = bdaPending;
      items = rows.map((r) => ({ kind: 'bda', id: r.id, title: r.title, description: r.description, category: r.category, status: r.status, createdAt: r.updated_at?.toISOString() }));
    }

    if (kindFilter === 'concern') {
      try {
        const rows = await this.core.$queryRaw<any[]>`
          SELECT id, title, description, review_status::text AS status, updated_at
          FROM concerns WHERE org_id = ${orgId} AND review_status = 'PENDING' AND kind::text = 'ON_DEMAND'
            AND (${!hasSearch} OR title ILIKE ${pattern})
          ORDER BY updated_at DESC OFFSET ${skip} LIMIT ${limit}
        `;
        total = concernPending;
        items = rows.map((r) => ({ kind: 'concern', id: r.id, title: r.title, description: r.description, status: r.status, createdAt: r.updated_at?.toISOString() }));
      } catch { total = 0; items = []; }
    }

    if (kindFilter === 'plannedAudit') {
      try {
        const rows = await this.core.$queryRaw<any[]>`
          SELECT id, title, description, review_status::text AS status, updated_at
          FROM concerns WHERE org_id = ${orgId} AND review_status = 'PENDING' AND kind::text = 'PLANNED'
            AND (${!hasSearch} OR title ILIKE ${pattern})
          ORDER BY updated_at DESC OFFSET ${skip} LIMIT ${limit}
        `;
        total = plannedAuditPending;
        items = rows.map((r) => ({ kind: 'plannedAudit', id: r.id, title: r.title, description: r.description, status: r.status, createdAt: r.updated_at?.toISOString() }));
      } catch { total = 0; items = []; }
    }

    if (kindFilter === 'flix') {
      try {
        const rows = await this.core.$queryRaw<any[]>`
          SELECT id, title, status::text, updated_at
          FROM flix_videos WHERE org_id = ${orgId} AND status::text = 'PENDING'
            AND (${!hasSearch} OR title ILIKE ${pattern})
          ORDER BY updated_at DESC OFFSET ${skip} LIMIT ${limit}
        `;
        total = flixPending;
        items = rows.map((r) => ({ kind: 'flix', id: r.id, title: r.title, status: r.status, createdAt: r.updated_at?.toISOString() }));
      } catch { total = 0; items = []; }
    }

    if (kindFilter === 'audit') {
      try {
        const rows = await this.core.$queryRaw<any[]>`
          SELECT id, title, status::text, updated_at
          FROM audit_definitions WHERE org_id = ${orgId} AND status::text = 'PENDING_APPROVAL'
            AND (${!hasSearch} OR title ILIKE ${pattern})
          ORDER BY updated_at DESC OFFSET ${skip} LIMIT ${limit}
        `;
        total = auditDefPending;
        items = rows.map((r) => ({ kind: 'audit', id: r.id, title: r.title, status: r.status, createdAt: r.updated_at?.toISOString() }));
      } catch { total = 0; items = []; }
    }

    return {
      total,
      data: items,
      page,
      totalPages: Math.ceil(total / limit),
      counts,
      tasksByType,
    };
  }

  @Get('org-metadata')
  async orgMetadata(@Req() req: Request) {
    const { orgId } = req.auth!;
    let orgs: any[];
    try {
      orgs = await this.core.$queryRaw<any[]>`
        SELECT name, industry_pack, metadata_version, metadata_json FROM organizations WHERE id = ${orgId}
      `;
    } catch {
      orgs = await this.core.$queryRaw<any[]>`
        SELECT name, industry_pack, metadata_version FROM organizations WHERE id = ${orgId}
      `;
    }
    const org = orgs[0];
    const packId = org?.industry_pack ?? 'GENERAL_MANUFACTURING';

    const DEFAULT_MODULES = [
      { key: 'PROCEDURE', singular: 'Procedure', plural: 'Procedures', enabled: true, order: 1, supportsCustomFields: true },
      { key: 'ROUTINE', singular: 'Routine', plural: 'Routines', enabled: true, order: 2, supportsCustomFields: true },
      { key: 'INSPECTION', singular: 'Inspection', plural: 'Inspections', enabled: true, order: 3, supportsCustomFields: true },
      { key: 'TASK', singular: 'Task', plural: 'Tasks', enabled: true, order: 4, supportsCustomFields: true },
      { key: 'GUIDE', singular: 'Guide', plural: 'Guides', enabled: true, order: 5, supportsCustomFields: false },
      { key: 'BDA', singular: 'Breakdown analysis', plural: 'Breakdown analyses', enabled: true, order: 6, supportsCustomFields: true },
      { key: 'AUDIT', singular: 'Audit', plural: 'Audits', enabled: true, order: 7, supportsCustomFields: false },
      { key: 'FLIX', singular: 'Flix video', plural: 'Flix', enabled: true, order: 8, supportsCustomFields: false },
      { key: 'AREA_MAP', singular: 'Area map', plural: 'Area maps', enabled: true, order: 9, supportsCustomFields: false },
      { key: 'CAPTURE', singular: 'Capture', plural: 'Captures', enabled: true, order: 10, supportsCustomFields: false },
    ];

    const saved = org?.metadata_json?.modules as any[] | undefined;
    const modules = DEFAULT_MODULES.map((def) => {
      const custom = saved?.find((s: any) => s.key === def.key);
      return {
        key: def.key,
        singular: custom?.singular ?? def.singular,
        plural: custom?.plural ?? def.plural,
        enabled: custom?.enabled ?? def.enabled,
        order: custom?.order ?? def.order,
        defaultSingular: def.singular,
        defaultPlural: def.plural,
        defaultEnabled: true,
        defaultOrder: def.order,
        supportsCustomFields: def.supportsCustomFields,
        customised: !!custom,
      };
    }).sort((a, b) => a.order - b.order);

    return {
      orgId,
      orgName: org?.name ?? orgId,
      pack: { id: packId, name: packId.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()), version: 1 },
      metadataVersion: org?.metadata_version ?? 1,
      modules,
      fields: {},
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
