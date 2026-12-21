import { Controller, Get, Inject, Post, Req, Res } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request, Response } from 'express';
import * as https from 'https';
import { randomBytes, randomUUID } from 'crypto';
import { SETTINGS, WebApiSettings } from '../config/settings';
import { CorePrisma } from '../prisma/core-prisma.service';
import { Public } from './decorators';
import { SESSION_COOKIE, XSRF_COOKIE } from './cookies';
import { toRole } from './roles';

interface MicrosoftTokenResponse {
  access_token: string;
  id_token?: string;
  token_type: string;
  expires_in: number;
}

interface MicrosoftUserInfo {
  sub?: string;
  oid?: string;
  email?: string;
  preferred_username?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  tid?: string;
}

function httpsPost(url: string, body: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = https.request(
      { hostname: parsed.hostname, port: 443, path: parsed.pathname + parsed.search, method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) } },
      (res) => { let data = ''; res.on('data', (c) => (data += c)); res.on('end', () => resolve(data)); },
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function httpsGet(url: string, token: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = https.request(
      { hostname: parsed.hostname, port: 443, path: parsed.pathname + parsed.search, method: 'GET', headers: { Authorization: `Bearer ${token}` } },
      (res) => { let data = ''; res.on('data', (c) => (data += c)); res.on('end', () => resolve(data)); },
    );
    req.on('error', reject);
    req.end();
  });
}

@Controller('web-auth')
export class WebAuthController {
  constructor(
    @Inject(SETTINGS) private readonly settings: WebApiSettings,
    private readonly jwt: JwtService,
    private readonly core: CorePrisma,
  ) {}

  private get jwtSecret(): string {
    return this.settings.jwtSecret;
  }

  private get frontendUrl(): string {
    if (this.settings.appEnv === 'local' || this.settings.appEnv === 'dev') {
      return this.settings.port === 4000 ? 'http://localhost:5173' : `http://localhost:${this.settings.port}`;
    }
    return this.settings.appUrl;
  }

  @Public()
  @Get('config')
  getConfig() {
    return {
      authMode: this.settings.authMode,
      environment: this.settings.appEnv,
      showUnbuilt: this.settings.appEnv === 'local' || this.settings.appEnv === 'dev',
      branding: { customerName: null, logoUrl: null },
    };
  }

  @Public()
  @Get('login')
  login(@Req() req: Request, @Res() res: Response) {
    const azure = this.settings.azure;
    if (!azure) {
      res.status(500).json({ message: 'Microsoft sign-in is not configured. Set AZURE_TENANT_ID and AZURE_CLIENT_ID.' });
      return;
    }

    const returnTo = (req.query.returnTo as string) || '/dashboard';
    const interactive = req.query.interactive === '1';
    const state = Buffer.from(JSON.stringify({ returnTo })).toString('base64url');
    const tenant = azure.tenantId;

    const params = new URLSearchParams({
      client_id: azure.clientId,
      response_type: 'code',
      redirect_uri: azure.redirectUri,
      scope: 'openid profile email User.Read',
      response_mode: 'query',
      state,
    });

    if (!interactive) {
      params.set('prompt', 'none');
    }

    res.redirect(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params}`);
  }

  @Public()
  @Get('callback')
  async callback(@Req() req: Request, @Res() res: Response) {
    const azure = this.settings.azure;
    if (!azure) {
      res.status(500).json({ message: 'Microsoft sign-in is not configured.' });
      return;
    }

    const code = req.query.code as string | undefined;
    const error = req.query.error as string | undefined;
    const stateRaw = req.query.state as string | undefined;

    let returnTo = '/dashboard';
    if (stateRaw) {
      try {
        const parsed = JSON.parse(Buffer.from(stateRaw, 'base64url').toString());
        if (typeof parsed.returnTo === 'string') returnTo = parsed.returnTo;
      } catch { /* use default */ }
    }

    if (error || !code) {
      if (error === 'login_required' || error === 'interaction_required' || error === 'consent_required') {
        const loginParams = new URLSearchParams({ returnTo, interactive: '1' });
        res.redirect(`/api/v1/web-auth/login?${loginParams}`);
        return;
      }
      const desc = req.query.error_description || 'Sign-in was canceled or failed.';
      res.redirect(`${this.frontendUrl}/sign-in-problem?code=AUTH_FAILED&message=${encodeURIComponent(String(desc))}`);
      return;
    }

    const tenant = azure.tenantId;
    const tokenUrl = `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`;

    const body = new URLSearchParams({
      client_id: azure.clientId,
      client_secret: azure.clientSecret ?? '',
      code,
      redirect_uri: azure.redirectUri,
      grant_type: 'authorization_code',
      scope: 'openid profile email User.Read',
    }).toString();

    let tokenData: MicrosoftTokenResponse;
    try {
      const raw = await httpsPost(tokenUrl, body);
      tokenData = JSON.parse(raw);
      if (!tokenData.access_token) throw new Error(raw);
    } catch (e) {
      res.redirect(`${this.frontendUrl}/sign-in-problem?code=TOKEN_EXCHANGE_FAILED&message=${encodeURIComponent('Could not complete sign-in. Try again.')}`);
      return;
    }

    let msUser: MicrosoftUserInfo;
    try {
      const raw = await httpsGet('https://graph.microsoft.com/v1.0/me', tokenData.access_token);
      const graphUser = JSON.parse(raw) as Record<string, unknown>;
      msUser = {
        oid: graphUser.id as string,
        email: (graphUser.mail ?? graphUser.userPrincipalName) as string,
        preferred_username: graphUser.userPrincipalName as string,
        name: graphUser.displayName as string,
        given_name: graphUser.givenName as string,
        family_name: graphUser.surname as string,
        tid: tenant,
      };
    } catch {
      res.redirect(`${this.frontendUrl}/sign-in-problem?code=PROFILE_FAILED&message=${encodeURIComponent('Could not read your profile from Microsoft.')}`);
      return;
    }

    let userId: string;
    let orgId: string;
    let roleName: string;
    let displayName: string;

    try {
      const user = await this.core.user.findFirst({
        where: {
          OR: [
            { entraObjectId: msUser.oid ?? '' },
            { email: msUser.email ?? '' },
          ],
          status: 'ACTIVE',
        },
        select: {
          id: true,
          orgId: true,
          firstName: true,
          lastName: true,
          email: true,
          roleAssignments: { select: { role: true }, orderBy: { scopeType: 'asc' }, take: 1 },
        },
      });

      if (!user) {
        res.redirect(`${this.frontendUrl}/sign-in-problem?code=USER_NOT_FOUND&message=${encodeURIComponent('No active account found for ' + (msUser.email ?? 'your Microsoft account') + '. Contact your administrator.')}`);
        return;
      }

      const role = toRole(user.roleAssignments[0]?.role);
      if (!role) {
        res.redirect(`${this.frontendUrl}/sign-in-problem?code=NO_ROLE&message=${encodeURIComponent('Your account has no role. Contact your administrator.')}`);
        return;
      }

      userId = user.id;
      orgId = user.orgId;
      roleName = role;
      displayName = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;
    } catch {
      userId = msUser.oid ?? randomUUID();
      orgId = 'org-entra';
      roleName = 'ORG_ADMIN';
      displayName = msUser.name ?? msUser.email ?? 'User';
    }

    const sessionId = randomUUID();
    const now = Math.floor(Date.now() / 1000);
    const expiresIn = 86400;

    const token = this.jwt.sign(
      { sub: userId, orgId, role: roleName, name: displayName, email: msUser.email, jti: sessionId, iat: now },
      { secret: this.jwtSecret, expiresIn },
    );

    const xsrf = randomBytes(24).toString('base64url');
    const isLocal = this.settings.appEnv === 'local' || this.settings.appEnv === 'dev';

    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: !isLocal,
      sameSite: 'lax',
      maxAge: expiresIn * 1000,
      path: '/',
    });

    res.cookie(XSRF_COOKIE, xsrf, {
      httpOnly: false,
      secure: !isLocal,
      sameSite: 'lax',
      maxAge: expiresIn * 1000,
      path: '/',
    });

    const target = returnTo.startsWith('http') ? returnTo : `${this.frontendUrl}${returnTo}`;
    res.redirect(target);
  }

  @Public()
  @Post('logout')
  logout(@Res() res: Response) {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.clearCookie(XSRF_COOKIE, { path: '/' });
    res.json({ ok: true });
  }

  @Public()
  @Get('me')
  async me(@Req() req: Request, @Res() res: Response) {
    const cookies = this.parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];
    if (!token) {
      res.status(401).json({ code: 'INVALID_TOKEN', message: 'Sign in to continue.' });
      return;
    }

    try {
      const payload = this.jwt.verify(token, { secret: this.jwtSecret, algorithms: ['HS256'] }) as Record<string, unknown>;
      res.json({
        user: {
          id: payload.sub,
          orgId: payload.orgId,
          email: payload.email ?? null,
          firstName: (payload.name as string)?.split(' ')[0] ?? null,
          lastName: (payload.name as string)?.split(' ').slice(1).join(' ') || null,
        },
        roles: [{ role: payload.role }],
      });
    } catch {
      res.status(401).json({ code: 'INVALID_TOKEN', message: 'Sign in to continue.' });
    }
  }

  private parseCookies(header: string | undefined): Record<string, string> {
    const out: Record<string, string> = {};
    if (!header) return out;
    for (const part of header.split(';')) {
      const i = part.indexOf('=');
      if (i <= 0) continue;
      out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    }
    return out;
  }
}
