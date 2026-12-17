import * as http from 'http';
import * as https from 'https';
import { NextFunction, Request, RequestHandler, Response } from 'express';

/** The /api/v1 paths web-api serves itself. Everything else under /api/v1 goes to api-service. */
export const OWNED_PREFIXES = [
  '/api/v1/attributes',
  '/api/v1/org-admin/attributes',
  '/api/v1/org-admin/metadata',
  '/api/v1/org-admin/overview',
  '/api/v1/org-admin/trail',
  '/api/v1/org-admin/contacts',
  '/api/v1/org-admin/users',
  '/api/v1/org-admin/billing',
  '/api/v1/invitations',
  '/api/v1/dashboard',
  '/api/v1/activities',
  '/api/v1/procedures',
  '/api/v1/routines',
  '/api/v1/audits',
  '/api/v1/platform',
  '/api/v1/users',
  '/api/v1/org-metadata',
  '/api/v1/approvals',
  '/api/v1/web-api',
  '/api/v1/web-auth',
] as const;

export function isOwnedPath(url: string): boolean {
  const p = url.split('?')[0];
  return OWNED_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));
}

/**
 * ADR-015 §3 (strangler): the portal talks only to web-api; a route web-api does not own yet is
 * forwarded to api-service UNCHANGED (method, path, query, headers including cookies and x-*, raw
 * body) and api-service's answer comes back unchanged (status, headers including every Set-Cookie,
 * body streamed). web-api does not authenticate forwarded requests: api-service does.
 * Mounted before the body parser, so a forwarded body is never consumed.
 */
export function createGateway(apiServiceUrl: string): RequestHandler {
  const target = new URL(apiServiceUrl);
  const client = target.protocol === 'https:' ? https : http;
  const basePath = target.pathname.replace(/\/+$/, '');

  return (req: Request, res: Response, next: NextFunction) => {
    const url = req.originalUrl || req.url;
    if (!url.startsWith('/api/v1') || isOwnedPath(url)) return next();

    const headers: http.OutgoingHttpHeaders = { ...req.headers, host: target.host };
    const fwdFor = req.headers['x-forwarded-for'];
    headers['x-forwarded-for'] = [fwdFor, req.socket.remoteAddress].filter(Boolean).join(', ');
    headers['x-forwarded-host'] = req.headers['x-forwarded-host'] ?? req.headers.host;
    headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] ?? req.protocol;

    const upstream = client.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || undefined,
        method: req.method,
        path: `${basePath}${url}`,
        headers,
      },
      (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(res);
      },
    );
    upstream.setTimeout(120_000, () => upstream.destroy(new Error('api-service timed out')));
    upstream.on('error', () => {
      if (!res.headersSent) {
        res.status(502).json({
          statusCode: 502,
          code: 'API_SERVICE_UNAVAILABLE',
          message: 'The AiQMate service could not be reached. Try again.',
        });
      } else {
        res.end();
      }
    });
    req.pipe(upstream);
  };
}
