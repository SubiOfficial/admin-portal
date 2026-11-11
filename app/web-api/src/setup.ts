import { INestApplication } from '@nestjs/common';
import { json } from 'express';
import { createGateway, OWNED_PREFIXES } from './gateway/gateway';

export const GLOBAL_PREFIX = 'api/v1';

/**
 * Shared by main.ts and the tests. Order matters: the gateway runs first and forwards every
 * /api/v1 route web-api does not own, with its body untouched; the JSON body parser is mounted only
 * on web-api's own routes (the app is created with bodyParser: false).
 */
export function configureApp(app: INestApplication, apiServiceUrl: string): void {
  app.use(createGateway(apiServiceUrl));
  app.use([...OWNED_PREFIXES], json({ limit: '256kb' }));
  app.setGlobalPrefix(GLOBAL_PREFIX);
  const http = app.getHttpAdapter().getInstance();
  if (typeof http.disable === 'function') http.disable('x-powered-by');
}
