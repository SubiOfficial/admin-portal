import { config } from 'dotenv';
import { resolve, join } from 'path';
config({ path: resolve(__dirname, '..', '.env') });
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { existsSync } from 'fs';
import { AppModule } from './app.module';
import { readSettings } from './config/settings';
import { configureApp } from './setup';

async function bootstrap(): Promise<void> {
  const settings = readSettings();
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  configureApp(app, settings.apiServiceUrl);

  const frontendDist = resolve(__dirname, '..', '..', 'web', 'dist');
  if (existsSync(frontendDist)) {
    const express = await import('express');
    const http = app.getHttpAdapter().getInstance();
    http.use(express.static(frontendDist));
    http.use((req: any, res: any, next: any) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
      res.sendFile(join(frontendDist, 'index.html'));
    });
    new Logger('web-api').log(`Serving frontend from ${frontendDist}`);
  }

  app.enableShutdownHooks();
  await app.listen(settings.port);
  new Logger('web-api').log(`web-api listening on :${settings.port} (auth ${settings.authMode}, env ${settings.appEnv}); forwarding to ${settings.apiServiceUrl}`);
}

void bootstrap();
