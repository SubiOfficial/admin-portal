import { config } from 'dotenv';
import { resolve } from 'path';
config({ path: resolve(__dirname, '..', '.env') });
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { readSettings } from './config/settings';
import { configureApp } from './setup';

async function bootstrap(): Promise<void> {
  const settings = readSettings();
  // bodyParser off: forwarded requests must reach api-service with their body unread (setup.ts).
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  configureApp(app, settings.apiServiceUrl);
  app.enableShutdownHooks();
  await app.listen(settings.port);
  new Logger('web-api').log(`web-api listening on :${settings.port} (auth ${settings.authMode}, env ${settings.appEnv}); forwarding to ${settings.apiServiceUrl}`);
}

void bootstrap();
