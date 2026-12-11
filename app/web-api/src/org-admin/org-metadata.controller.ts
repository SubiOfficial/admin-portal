import { Body, Controller, Post, Put, Req } from '@nestjs/common';
import { Request } from 'express';
import { Roles } from '../auth/decorators';
import { ApiServiceClient } from '../gateway/api-service-client';

@Controller('org-admin/metadata')
export class OrgMetadataController {
  constructor(private readonly api: ApiServiceClient) {}

  @Put('modules')
  @Roles('ORG_ADMIN')
  async saveModules(@Req() req: Request, @Body() body: any) {
    return this.api.forward(req, 'PUT', '/api/v1/org-admin/metadata/modules', body);
  }

  @Post('modules/reset')
  @Roles('ORG_ADMIN')
  async resetModules(@Req() req: Request) {
    return this.api.forward(req, 'POST', '/api/v1/org-admin/metadata/modules/reset');
  }
}
