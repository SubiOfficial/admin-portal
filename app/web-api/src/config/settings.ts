// web-api settings, read once from the environment (ADR-015). Secrets are never logged.

export type AuthMode = 'dev' | 'entra';

export interface WebApiSettings {
  port: number;
  authMode: AuthMode;
  appEnv: string;
  jwtSecret: string;
  apiServiceUrl: string;
}

export function readSettings(env: NodeJS.ProcessEnv = process.env): WebApiSettings {
  const authMode = (env.AUTH_MODE ?? 'entra').trim().toLowerCase() === 'dev' ? 'dev' : 'entra';
  const appEnv = (env.APP_ENV ?? 'production').trim();
  if (authMode === 'dev' && !['local', 'dev', 'test'].includes(appEnv)) {
    // Dev headers let a caller claim any user; never in Stage or Production.
    throw new Error(`AUTH_MODE=dev is not allowed when APP_ENV=${appEnv}`);
  }
  const jwtSecret = env.JWT_SECRET ?? '';
  if (authMode === 'entra' && jwtSecret.length < 16) {
    throw new Error('JWT_SECRET is required (the same secret as api-service) when AUTH_MODE=entra');
  }
  return {
    port: Number(env.PORT ?? 3100) || 3100,
    authMode,
    appEnv,
    jwtSecret,
    apiServiceUrl: (env.API_SERVICE_URL ?? 'http://localhost:3000').replace(/\/+$/, ''),
  };
}

export const SETTINGS = Symbol('WEB_API_SETTINGS');
