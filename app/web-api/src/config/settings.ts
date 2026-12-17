// web-api settings, read once from the environment (ADR-015). Secrets are never logged.

export type AuthMode = 'dev' | 'entra';

export interface AzureSsoConfig {
  tenantId: string;
  clientId: string;
  clientSecret: string | null;
  redirectUri: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface WebApiSettings {
  port: number;
  authMode: AuthMode;
  appEnv: string;
  jwtSecret: string;
  apiServiceUrl: string;
  appUrl: string;
  azure: AzureSsoConfig | null;
  smtp: SmtpConfig | null;
  graphSenderEmail: string | null;
  graphClientId: string | null;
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
  const appUrl = (env.APP_URL ?? `http://localhost:${env.PORT ?? 3100}`).replace(/\/+$/, '');
  const azureTenantId = env.AZURE_TENANT_ID?.trim();
  const azureClientId = env.AZURE_CLIENT_ID?.trim();
  const azureClientSecret = env.AZURE_CLIENT_SECRET?.trim();
  const redirectUri = env.WEB_AUTH_REDIRECT_URI?.trim() || `${appUrl}/api/v1/web-auth/callback`;
  const azure: AzureSsoConfig | null =
    azureTenantId && azureClientId
      ? { tenantId: azureTenantId, clientId: azureClientId, clientSecret: azureClientSecret || null, redirectUri }
      : null;

  const smtpHost = env.SMTP_HOST?.trim();
  const smtpUser = env.SMTP_USER?.trim();
  const smtpPass = env.SMTP_PASS?.trim();
  const smtpFrom = env.SMTP_FROM?.trim();
  const smtp: SmtpConfig | null =
    smtpHost && smtpUser && smtpPass
      ? {
          host: smtpHost,
          port: Number(env.SMTP_PORT ?? 587) || 587,
          secure: env.SMTP_SECURE === 'true',
          user: smtpUser,
          pass: smtpPass,
          from: smtpFrom || smtpUser,
        }
      : null;

  return {
    port: Number(env.PORT ?? 3100) || 3100,
    authMode,
    appEnv,
    jwtSecret,
    apiServiceUrl: (env.API_SERVICE_URL ?? 'http://localhost:3000').replace(/\/+$/, ''),
    appUrl,
    azure,
    smtp,
    graphSenderEmail: env.GRAPH_SENDER_EMAIL?.trim() || null,
    graphClientId: env.GRAPH_CLIENT_ID?.trim() || null,
  };
}

export const SETTINGS = Symbol('WEB_API_SETTINGS');
