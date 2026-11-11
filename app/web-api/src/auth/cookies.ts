import { timingSafeEqual } from 'crypto';

/** The cookies api-service's web sign-in sets (SPEC-036 FR-WEB-004); web-api reads, never sets them. */
export const SESSION_COOKIE = 'aiq_session';
export const XSRF_COOKIE = 'aiq_xsrf';
export const XSRF_HEADER = 'x-xsrf-token';

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i <= 0) continue;
    const k = part.slice(0, i).trim();
    if (!k || k in out) continue;
    try {
      out[k] = decodeURIComponent(part.slice(i + 1).trim());
    } catch {
      out[k] = part.slice(i + 1).trim();
    }
  }
  return out;
}

/** Constant-time comparison; false on any length difference or an empty value. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length > 0 && ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function isUnsafeMethod(method: string | undefined): boolean {
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes((method ?? '').toUpperCase());
}
