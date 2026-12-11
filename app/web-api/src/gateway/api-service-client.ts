import { Inject, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { SETTINGS, WebApiSettings } from '../config/settings';
import { ApiError } from '../common/api-error';

@Injectable()
export class ApiServiceClient {
  readonly baseUrl: string;

  constructor(@Inject(SETTINGS) settings: WebApiSettings) {
    this.baseUrl = settings.apiServiceUrl;
  }

  async forward(req: Request, method: string, path: string, body?: unknown): Promise<unknown> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {};

    if (body !== undefined) headers['content-type'] = 'application/json';

    if (req.headers.cookie) headers.cookie = req.headers.cookie;
    for (const h of ['x-user-id', 'x-org-id', 'x-user-role', 'x-xsrf-token', 'authorization'] as const) {
      const v = req.headers[h];
      if (typeof v === 'string') headers[h] = v;
    }

    // When web-api has authenticated the user (via session cookie or dev headers),
    // forward the identity as dev headers so api-service's DevAuthGuard accepts it.
    // api-service expects PascalCase roles (OrgAdmin, Supervisor), not UPPER_SNAKE (ORG_ADMIN).
    const auth = (req as any).auth;
    if (auth && !headers['x-user-id']) {
      headers['x-user-id'] = auth.userId;
      headers['x-org-id'] = auth.orgId;
      const roleMap: Record<string, string> = {
        SUPER_ADMIN: 'SuperAdmin', ORG_ADMIN: 'OrgAdmin', MANAGER: 'Manager',
        SUPERVISOR: 'Supervisor', OPERATOR: 'Operator', EXPERT: 'Expert',
      };
      headers['x-user-role'] = roleMap[auth.role] ?? auth.role;
    }

    let res: Response;
    try {
      res = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(502, 'API_SERVICE_UNAVAILABLE', 'The AiQMate service could not be reached. api-service is not running on port 3000.');
    }

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new ApiError(
        data?.statusCode ?? res.status,
        data?.code ?? 'API_SERVICE_ERROR',
        data?.message ?? 'api-service request failed',
      );
    }

    return data;
  }
}
