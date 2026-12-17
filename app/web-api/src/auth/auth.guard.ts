import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { ApiError } from '../common/api-error';
import { SETTINGS, WebApiSettings } from '../config/settings';
import { CorePrisma } from '../prisma/core-prisma.service';
import { AuthContext } from './auth-context';
import { SESSION_COOKIE, XSRF_COOKIE, XSRF_HEADER, isUnsafeMethod, parseCookies, safeEqual } from './cookies';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators';
import { Role, toRole } from './roles';

interface SessionJwt {
  sub?: unknown;
  securityStamp?: unknown;
  jti?: unknown;
  orgId?: unknown;
  role?: unknown;
}

const SIGN_IN_AGAIN = 'Your session has ended. Sign in again.';

/**
 * Every web-api route (ADR-015 §4, §5). Forwarded requests never reach it: api-service authenticates those.
 *
 * - AUTH_MODE=dev (local only): x-user-id, x-org-id, x-user-role, as api-service's DevAuthGuard.
 * - AUTH_MODE=entra: ONLY the HttpOnly `aiq_session` cookie (web-api serves the portal; a bearer
 *   header is ignored). The session token is api-service's own (token exchange), verified with the
 *   shared secret, then checked read-only exactly as api-service does: the Session row (jti) is live,
 *   the user is ACTIVE with the same security stamp, the role is the first role assignment by scope.
 * - CSRF (entra): a change needs X-XSRF-TOKEN equal to the aiq_xsrf cookie, checked before any read.
 * - The Super Admin is a platform role (ADR-012 §7): every web-api route is tenant data, so 403.
 * - @Roles(): any other role answers 403 FORBIDDEN_ROLE.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly core: CorePrisma,
    @Inject(SETTINGS) private readonly settings: WebApiSettings,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const req = context.switchToHttp().getRequest<Request>();
    const auth = this.settings.authMode === 'dev' ? await this.fromDevHeaders(req) : await this.fromSessionCookie(req);
    req.auth = auth;

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (auth.role === 'SUPER_ADMIN' && (!roles || !roles.includes('SUPER_ADMIN'))) {
      throw new ApiError(
        403,
        'PLATFORM_ROLE_NO_TENANT_DATA',
        'The Super Admin role manages the platform and cannot open customer data. An Org Admin of the organisation can.',
      );
    }
    if (roles && !roles.includes(auth.role)) {
      throw new ApiError(403, 'FORBIDDEN_ROLE', 'Your role cannot do this.');
    }
    return true;
  }

  private async fromDevHeaders(req: Request): Promise<AuthContext> {
    const userId = header(req, 'x-user-id');
    let orgId = header(req, 'x-org-id');
    if (!userId || !orgId) throw new ApiError(401, 'INVALID_TOKEN', 'Auth headers x-user-id and x-org-id are required.');
    const role = toRole(header(req, 'x-user-role'));
    if (!role) throw new ApiError(401, 'INVALID_TOKEN', 'The x-user-role header is missing or not a role.');

    const cacheKey = `${role}`;
    if (!AuthGuard.devUserCache.has(cacheKey)) {
      const rows = await this.core.$queryRaw<{ id: string; org_id: string }[]>`
        SELECT u.id, u.org_id FROM users u
        JOIN role_assignments r ON r.user_id = u.id
        WHERE u.status = 'ACTIVE' AND r.role::text = ${role}
        ORDER BY u.org_id, u.email LIMIT 1
      `;
      if (rows.length > 0) {
        AuthGuard.devUserCache.set(cacheKey, { userId: rows[0].id, orgId: rows[0].org_id });
      }
    }
    const resolved = AuthGuard.devUserCache.get(cacheKey);
    if (resolved) {
      return { userId: resolved.userId, orgId: resolved.orgId, role };
    }

    if (orgId === 'demo-org' || orgId === 'org-c1001') {
      if (!AuthGuard.resolvedDevOrg) {
        const rows = await this.core.$queryRaw<{ id: string }[]>`SELECT id FROM organizations WHERE purged_at IS NULL ORDER BY seats_used DESC LIMIT 1`;
        AuthGuard.resolvedDevOrg = rows[0]?.id ?? orgId;
      }
      orgId = AuthGuard.resolvedDevOrg;
    }
    return { userId, orgId, role };
  }

  private static resolvedDevOrg: string | null = null;
  private static devUserCache = new Map<string, { userId: string; orgId: string }>();

  private async fromSessionCookie(req: Request): Promise<AuthContext> {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];
    if (!token) throw new ApiError(401, 'INVALID_TOKEN', 'Sign in to continue.');

    if (isUnsafeMethod(req.method)) {
      const sent = header(req, XSRF_HEADER) ?? '';
      const expected = cookies[XSRF_COOKIE] ?? '';
      if (!safeEqual(sent, expected)) {
        throw new ApiError(403, 'CSRF_FAILED', 'The request could not be verified. Reload the page and try again.');
      }
    }

    const secret = this.settings.jwtSecret;
    if (!secret) throw new ApiError(401, 'INVALID_TOKEN', 'Sign in to continue.');

    let payload: SessionJwt;
    try {
      payload = this.jwt.verify<SessionJwt>(token, { secret, algorithms: ['HS256'] });
    } catch {
      throw new ApiError(401, 'INVALID_TOKEN', 'Sign in to continue.');
    }

    const { sub, orgId: payloadOrgId, role: payloadRole, securityStamp, jti } = payload;
    if (typeof sub !== 'string') throw new ApiError(401, 'INVALID_TOKEN', 'Sign in to continue.');

    // Web-api-issued tokens carry orgId and role directly (no DB lookup needed).
    if (typeof payloadOrgId === 'string' && typeof payloadRole === 'string') {
      const role = toRole(payloadRole);
      if (!role) throw new ApiError(403, 'FORBIDDEN_ROLE', 'Your account has no role. Contact your administrator.');
      return { userId: sub, orgId: payloadOrgId, role };
    }

    // Api-service-issued tokens: validate against the core DB.
    if (typeof securityStamp !== 'string' || typeof jti !== 'string') {
      throw new ApiError(401, 'INVALID_TOKEN', 'Sign in to continue.');
    }

    const session = await this.core.session.findUnique({
      where: { id: jti },
      select: { userId: true, revokedAt: true, onlineExpiresAt: true },
    });
    if (!session || session.userId !== sub || session.revokedAt !== null || session.onlineExpiresAt.getTime() <= Date.now()) {
      throw new ApiError(401, 'SESSION_REVOKED', SIGN_IN_AGAIN);
    }

    const user = await this.core.user.findUnique({
      where: { id: sub },
      select: {
        orgId: true,
        status: true,
        securityStamp: true,
        roleAssignments: { select: { role: true }, orderBy: { scopeType: 'asc' }, take: 1 },
      },
    });
    if (!user) throw new ApiError(401, 'SESSION_REVOKED', SIGN_IN_AGAIN);
    if (user.status !== 'ACTIVE') throw new ApiError(403, 'USER_NOT_ACTIVE', 'Your account is not active. Contact your administrator.');
    if (user.securityStamp !== securityStamp) throw new ApiError(401, 'SESSION_REVOKED', SIGN_IN_AGAIN);
    const role = toRole(user.roleAssignments[0]?.role);
    if (!role) throw new ApiError(403, 'FORBIDDEN_ROLE', 'Your account has no role. Contact your administrator.');
    return { userId: sub, orgId: user.orgId, role };
  }
}

function header(req: Request, name: string): string | null {
  const v = req.headers[name];
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === 'string' && s.trim() ? s.trim() : null;
}
