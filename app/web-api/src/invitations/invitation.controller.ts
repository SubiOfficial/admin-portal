import { Body, Controller, Get, Inject, Param, Post, Put, Query, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { randomBytes, createHash, randomUUID } from 'crypto';
import { Roles, Public } from '../auth/decorators';
import { SETTINGS, WebApiSettings } from '../config/settings';
import { CorePrisma } from '../prisma/core-prisma.service';
import { WebPrisma } from '../prisma/web-prisma.service';
import { EmailService } from '../email/email.service';
import { ApiError } from '../common/api-error';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function roleName(r: string) {
  return r.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\B\w+/g, (m) => m.toLowerCase());
}

const EXPIRY_OPTIONS: Record<string, number> = {
  '1d': 1, '3d': 3, '7d': 7, '14d': 14, '30d': 30,
};

interface CreateInvitationDto {
  email: string;
  role: string;
  menuPermissions: string[];
  expiryDays: string;
  message?: string;
}

@Controller('invitations')
export class InvitationController {
  constructor(
    private readonly core: CorePrisma,
    private readonly web: WebPrisma,
    private readonly email: EmailService,
    @Inject(SETTINGS) private readonly settings: WebApiSettings,
  ) {}

  @Post()
  @Roles('ORG_ADMIN')
  async create(@Req() req: Request, @Body() body: CreateInvitationDto) {
    const { orgId, userId } = req.auth!;
    const { email, role, menuPermissions, expiryDays, message } = body;

    if (!email || !email.includes('@')) {
      throw new ApiError(400, 'INVALID_EMAIL', 'A valid email address is required.');
    }
    if (!role) {
      throw new ApiError(400, 'INVALID_ROLE', 'A role is required.');
    }
    if (!menuPermissions || !Array.isArray(menuPermissions) || menuPermissions.length === 0) {
      throw new ApiError(400, 'INVALID_PERMISSIONS', 'At least one menu permission must be selected.');
    }

    const days = EXPIRY_OPTIONS[expiryDays] ?? 7;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const existing = await this.web.webInvitation.findFirst({
      where: { orgId, email: email.toLowerCase(), status: { in: ['PENDING', 'SENT'] } },
    });
    if (existing) {
      throw new ApiError(409, 'DUPLICATE_INVITATION', 'A pending invitation already exists for this email. Revoke it first or resend it.');
    }

    const existingUser = await this.core.$queryRaw<{ id: string; status: string }[]>`
      SELECT id, status::text FROM users WHERE org_id = ${orgId} AND LOWER(email) = ${email.toLowerCase()} LIMIT 1`;
    if (existingUser.length > 0 && existingUser[0].status === 'ACTIVE') {
      throw new ApiError(409, 'USER_ALREADY_ACTIVE', 'This email already belongs to an active user in your organisation.');
    }

    const orgRows = await this.core.$queryRaw<{ name: string }[]>`SELECT name FROM organizations WHERE id = ${orgId}`;
    const orgName = orgRows[0]?.name ?? 'Your Organisation';

    const inviterRows = await this.core.$queryRaw<{ first_name: string | null; last_name: string | null; email: string }[]>`
      SELECT first_name, last_name, email FROM users WHERE id = ${userId}`;
    const inviter = inviterRows[0];
    const inviterName = inviter
      ? [inviter.first_name, inviter.last_name].filter(Boolean).join(' ') || inviter.email
      : 'An administrator';

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = hashToken(rawToken);
    const id = randomUUID();

    await this.web.webInvitation.create({
      data: {
        id,
        orgId,
        email: email.toLowerCase(),
        role,
        menuPermissions: menuPermissions as any,
        tokenHash,
        invitedById: userId,
        invitedByName: inviterName,
        message: message || null,
        expiresAt,
        status: 'PENDING',
      },
    });

    const acceptUrl = `${this.settings.appUrl}/accept-invitation?token=${rawToken}`;
    const menuLabels = menuPermissions.map((k) =>
      k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    );

    const { subject, html } = this.email.buildInvitationEmail({
      orgName,
      inviterName,
      role: roleName(role),
      acceptUrl,
      expiresAt,
      message,
      menuPermissions: menuLabels,
    });

    const result = await this.email.sendMail({ to: email, subject, html });

    if (result.success) {
      await this.web.webInvitation.update({ where: { id }, data: { status: 'SENT' } });
    }

    return {
      id,
      email,
      role,
      menuPermissions,
      expiresAt: expiresAt.toISOString(),
      status: result.success ? 'SENT' : 'PENDING',
      emailSent: result.success,
      emailError: result.error ?? null,
    };
  }

  @Get()
  @Roles('ORG_ADMIN')
  async list(@Req() req: Request, @Query('status') statusFilter?: string) {
    const { orgId } = req.auth!;

    const where: any = { orgId };
    if (statusFilter && ['PENDING', 'SENT', 'ACCEPTED', 'EXPIRED', 'REVOKED'].includes(statusFilter)) {
      where.status = statusFilter;
    }

    const invitations = await this.web.webInvitation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        menuPermissions: true,
        invitedByName: true,
        message: true,
        expiresAt: true,
        status: true,
        acceptedAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });

    const now = new Date();
    const items = invitations.map((inv) => {
      let status = inv.status;
      if ((status === 'PENDING' || status === 'SENT') && inv.expiresAt < now) {
        status = 'EXPIRED';
      }
      return {
        ...inv,
        status,
        expiresAt: inv.expiresAt.toISOString(),
        acceptedAt: inv.acceptedAt?.toISOString() ?? null,
        revokedAt: inv.revokedAt?.toISOString() ?? null,
        createdAt: inv.createdAt.toISOString(),
      };
    });

    return { items, total: items.length };
  }

  @Post(':id/resend')
  @Roles('ORG_ADMIN')
  async resend(@Req() req: Request, @Param('id') id: string) {
    const { orgId, userId } = req.auth!;
    const inv = await this.web.webInvitation.findFirst({ where: { id, orgId } });
    if (!inv) throw new ApiError(404, 'NOT_FOUND', 'Invitation not found.');
    if (inv.status === 'ACCEPTED') throw new ApiError(400, 'ALREADY_ACCEPTED', 'This invitation has already been accepted.');
    if (inv.status === 'REVOKED') throw new ApiError(400, 'REVOKED', 'This invitation was revoked. Create a new one.');

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.web.webInvitation.update({
      where: { id },
      data: { tokenHash, expiresAt, status: 'PENDING', updatedAt: new Date() },
    });

    const orgRows = await this.core.$queryRaw<{ name: string }[]>`SELECT name FROM organizations WHERE id = ${orgId}`;
    const orgName = orgRows[0]?.name ?? 'Your Organisation';

    const inviterName = inv.invitedByName ?? 'An administrator';
    const acceptUrl = `${this.settings.appUrl}/accept-invitation?token=${rawToken}`;
    const menuPerms = (inv.menuPermissions as string[]) ?? [];
    const menuLabels = menuPerms.map((k: string) => k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));

    const { subject, html } = this.email.buildInvitationEmail({
      orgName,
      inviterName,
      role: roleName(inv.role),
      acceptUrl,
      expiresAt,
      message: inv.message,
      menuPermissions: menuLabels,
    });

    const result = await this.email.sendMail({ to: inv.email, subject, html });
    if (result.success) {
      await this.web.webInvitation.update({ where: { id }, data: { status: 'SENT' } });
    }

    return { success: result.success, emailError: result.error ?? null, expiresAt: expiresAt.toISOString() };
  }

  @Put(':id/revoke')
  @Roles('ORG_ADMIN')
  async revoke(@Req() req: Request, @Param('id') id: string) {
    const { orgId } = req.auth!;
    const inv = await this.web.webInvitation.findFirst({ where: { id, orgId } });
    if (!inv) throw new ApiError(404, 'NOT_FOUND', 'Invitation not found.');
    if (inv.status === 'ACCEPTED') throw new ApiError(400, 'ALREADY_ACCEPTED', 'Cannot revoke an accepted invitation.');
    if (inv.status === 'REVOKED') throw new ApiError(400, 'ALREADY_REVOKED', 'This invitation is already revoked.');

    await this.web.webInvitation.update({
      where: { id },
      data: { status: 'REVOKED', revokedAt: new Date(), updatedAt: new Date() },
    });
    return { success: true };
  }

  @Put(':id/permissions')
  @Roles('ORG_ADMIN')
  async updatePermissions(@Req() req: Request, @Param('id') id: string, @Body() body: { menuPermissions: string[] }) {
    const { orgId } = req.auth!;
    const inv = await this.web.webInvitation.findFirst({ where: { id, orgId } });
    if (!inv) throw new ApiError(404, 'NOT_FOUND', 'Invitation not found.');
    if (inv.status === 'ACCEPTED' || inv.status === 'REVOKED') {
      throw new ApiError(400, 'CANNOT_EDIT', 'Cannot edit this invitation.');
    }

    await this.web.webInvitation.update({
      where: { id },
      data: { menuPermissions: body.menuPermissions as any, updatedAt: new Date() },
    });
    return { success: true };
  }

  @Public()
  @Get('validate/:token')
  async validate(@Param('token') token: string) {
    const tokenHash = hashToken(token);
    const inv = await this.web.webInvitation.findFirst({ where: { tokenHash } });
    if (!inv) throw new ApiError(404, 'INVALID_TOKEN', 'This invitation link is invalid.');
    if (inv.status === 'ACCEPTED') throw new ApiError(400, 'ALREADY_ACCEPTED', 'This invitation has already been accepted.');
    if (inv.status === 'REVOKED') throw new ApiError(400, 'REVOKED', 'This invitation has been revoked.');
    if (inv.expiresAt < new Date()) throw new ApiError(400, 'EXPIRED', 'This invitation has expired.');

    const orgRows = await this.core.$queryRaw<{ name: string }[]>`SELECT name FROM organizations WHERE id = ${inv.orgId}`;
    const orgName = orgRows[0]?.name ?? 'Organisation';
    const menuPerms = (inv.menuPermissions as string[]) ?? [];
    const menuLabels = menuPerms.map((k: string) => k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));

    return {
      email: inv.email,
      role: roleName(inv.role),
      orgName,
      menuPermissions: menuLabels,
      invitedByName: inv.invitedByName,
      expiresAt: inv.expiresAt.toISOString(),
    };
  }

  @Public()
  @Post('accept/:token')
  async accept(@Param('token') token: string, @Body() body: { firstName: string; lastName: string }, @Res() res: Response) {
    const tokenHash = hashToken(token);
    const inv = await this.web.webInvitation.findFirst({ where: { tokenHash } });
    if (!inv) throw new ApiError(404, 'INVALID_TOKEN', 'This invitation link is invalid.');
    if (inv.status === 'ACCEPTED') throw new ApiError(400, 'ALREADY_ACCEPTED', 'This invitation has already been accepted.');
    if (inv.status === 'REVOKED') throw new ApiError(400, 'REVOKED', 'This invitation has been revoked.');
    if (inv.expiresAt < new Date()) throw new ApiError(400, 'EXPIRED', 'This invitation has expired.');

    const { firstName, lastName } = body;
    if (!firstName?.trim()) throw new ApiError(400, 'INVALID_NAME', 'First name is required.');

    const existingUser = await this.core.$queryRaw<{ id: string; status: string }[]>`
      SELECT id, status::text FROM users WHERE org_id = ${inv.orgId} AND LOWER(email) = ${inv.email.toLowerCase()} LIMIT 1`;

    let targetUserId: string;

    if (existingUser.length > 0) {
      targetUserId = existingUser[0].id;
      await this.core.$executeRaw`
        UPDATE users SET first_name = ${firstName.trim()}, last_name = ${lastName?.trim() ?? ''},
        status = 'ACTIVE', activated_at = NOW() WHERE id = ${targetUserId}`;

      const existingRole = await this.core.$queryRaw<{ id: string }[]>`
        SELECT id FROM role_assignments WHERE user_id = ${targetUserId} AND role::text = ${inv.role} LIMIT 1`;
      if (existingRole.length === 0) {
        const raId = randomUUID();
        await this.core.$executeRaw`
          INSERT INTO role_assignments (id, user_id, role, scope_type, scope_id)
          VALUES (${raId}, ${targetUserId}, ${inv.role}::"Role", 'ORG'::"ScopeType", ${inv.orgId})`;
      }
    } else {
      targetUserId = randomUUID();
      const securityStamp = randomBytes(16).toString('hex');
      await this.core.$executeRaw`
        INSERT INTO users (id, org_id, email, first_name, last_name, status, security_stamp, user_type, invited_by_id, invited_at, activated_at)
        VALUES (${targetUserId}, ${inv.orgId}, ${inv.email.toLowerCase()}, ${firstName.trim()}, ${lastName?.trim() ?? ''},
                'ACTIVE'::"UserStatus", ${securityStamp}, 'EXTERNAL_GUEST'::"UserType", ${inv.invitedById}, NOW(), NOW())`;

      const raId = randomUUID();
      await this.core.$executeRaw`
        INSERT INTO role_assignments (id, user_id, role, scope_type, scope_id)
        VALUES (${raId}, ${targetUserId}, ${inv.role}::"Role", 'ORG'::"ScopeType", ${inv.orgId})`;
    }

    const menuPerms = (inv.menuPermissions as string[]) ?? [];
    if (menuPerms.length > 0) {
      await this.web.userMenuPermission.upsert({
        where: { userId_orgId: { userId: targetUserId, orgId: inv.orgId } },
        create: {
          id: randomUUID(),
          userId: targetUserId,
          orgId: inv.orgId,
          menuKeys: menuPerms as any,
          grantedBy: inv.invitedById,
        },
        update: {
          menuKeys: menuPerms as any,
          grantedBy: inv.invitedById,
          updatedAt: new Date(),
        },
      });
    }

    await this.web.webInvitation.update({
      where: { id: inv.id },
      data: { status: 'ACCEPTED', acceptedAt: new Date(), updatedAt: new Date() },
    });

    res.json({ success: true, message: 'Invitation accepted. You can now sign in.' });
  }

  @Get('user-permissions/:userId')
  @Roles('ORG_ADMIN', 'MANAGER', 'SUPERVISOR', 'EXPERT')
  async getUserPermissions(@Req() req: Request, @Param('userId') userId: string) {
    const { orgId } = req.auth!;
    const perm = await this.web.userMenuPermission.findUnique({
      where: { userId_orgId: { userId, orgId } },
    });
    return { menuKeys: perm ? (perm.menuKeys as string[]) : null };
  }

  @Get('my-permissions')
  @Roles('ORG_ADMIN', 'MANAGER', 'SUPERVISOR', 'EXPERT')
  async myPermissions(@Req() req: Request) {
    const { userId, orgId } = req.auth!;
    const perm = await this.web.userMenuPermission.findUnique({
      where: { userId_orgId: { userId, orgId } },
    });
    return { menuKeys: perm ? (perm.menuKeys as string[]) : null };
  }
}
