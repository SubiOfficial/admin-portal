import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AttributeDefinitionsService } from './attributes/attribute-definitions.service';
import { AttributeSeeder } from './attributes/attribute-seeder.service';
import { AttributesController, OrgAdminAttributesController } from './attributes/attributes.controllers';
import { ContentLookup } from './attributes/content-lookup.service';
import { ItemAttributesService } from './attributes/item-attributes.service';
import { AuthGuard } from './auth/auth.guard';
import { WebAuthController } from './auth/web-auth.controller';
import { SETTINGS, WebApiSettings, readSettings } from './config/settings';
import { ApiServiceClient } from './gateway/api-service-client';
import { DashboardController } from './dashboard/dashboard.controller';
import { HealthController } from './health/health.controller';
import { OrgAdminController } from './org-admin/org-admin.controller';
import { OrgMetadataController } from './org-admin/org-metadata.controller';
import { EmailService } from './email/email.service';
import { InvitationController } from './invitations/invitation.controller';
import { PlatformController } from './platform/platform.controller';
import { PrismaModule } from './prisma/prisma.module';
import { UsersController } from './users/users.controller';
import { WorkController } from './work/work.controller';

@Module({
  imports: [PrismaModule, JwtModule.register({})],
  controllers: [
    HealthController,
    WebAuthController,
    UsersController,
    DashboardController,
    WorkController,
    OrgAdminController,
    OrgMetadataController,
    OrgAdminAttributesController,
    AttributesController,
    InvitationController,
    PlatformController,
  ],
  providers: [
    { provide: SETTINGS, useFactory: (): WebApiSettings => readSettings() },
    { provide: APP_GUARD, useClass: AuthGuard },
    AttributeSeeder,
    ContentLookup,
    AttributeDefinitionsService,
    ItemAttributesService,
    ApiServiceClient,
    EmailService,
  ],
})
export class AppModule {}
