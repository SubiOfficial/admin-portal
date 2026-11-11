import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AttributeDefinitionsService } from './attributes/attribute-definitions.service';
import { AttributeSeeder } from './attributes/attribute-seeder.service';
import { AttributesController, OrgAdminAttributesController } from './attributes/attributes.controllers';
import { ContentLookup } from './attributes/content-lookup.service';
import { ItemAttributesService } from './attributes/item-attributes.service';
import { AuthGuard } from './auth/auth.guard';
import { SETTINGS, WebApiSettings, readSettings } from './config/settings';
import { HealthController } from './health/health.controller';
import { PrismaModule } from './prisma/prisma.module';

/** web-api (ADR-015): the portal's own backend. Routes it does not own are forwarded (gateway.ts). */
@Module({
  imports: [PrismaModule, JwtModule.register({})],
  controllers: [HealthController, OrgAdminAttributesController, AttributesController],
  providers: [
    { provide: SETTINGS, useFactory: (): WebApiSettings => readSettings() },
    { provide: APP_GUARD, useClass: AuthGuard },
    AttributeSeeder,
    ContentLookup,
    AttributeDefinitionsService,
    ItemAttributesService,
  ],
})
export class AppModule {}
