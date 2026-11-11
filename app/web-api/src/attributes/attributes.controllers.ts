import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { AuthContext } from '../auth/auth-context';
import { Roles } from '../auth/decorators';
import { TENANT_ROLES } from '../auth/roles';
import { AttributeDefinitionsService } from './attribute-definitions.service';
import { ItemAttributesService } from './item-attributes.service';

function who(req: Request): AuthContext {
  // AuthGuard sets this on every non-public route; its absence is a wiring bug, not a user error.
  if (!req.auth) throw new Error('AuthGuard did not run');
  return req.auth;
}

/** SPEC-040 US-001: /api/v1/org-admin/attributes. Org Admin only; orgId from the session, never the request. */
@Roles('ORG_ADMIN')
@Controller('org-admin/attributes')
export class OrgAdminAttributesController {
  constructor(private readonly defs: AttributeDefinitionsService) {}

  @Get()
  list(@Req() req: Request, @Query('feature') feature?: string, @Query('includeArchived') includeArchived?: string) {
    return this.defs.list(who(req).orgId, feature || undefined, includeArchived === 'true');
  }

  @Post()
  create(@Req() req: Request, @Body() body: unknown) {
    const a = who(req);
    return this.defs.create(a.orgId, a.userId, body);
  }

  @Put(':id')
  update(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const a = who(req);
    return this.defs.update(a.orgId, a.userId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async archive(@Req() req: Request, @Param('id') id: string): Promise<void> {
    const a = who(req);
    await this.defs.archive(a.orgId, a.userId, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  restore(@Req() req: Request, @Param('id') id: string) {
    const a = who(req);
    return this.defs.restore(a.orgId, a.userId, id);
  }
}

/** SPEC-040 US-002 / US-003: /api/v1/attributes. Every tenant role; filtered by the caller's access. */
@Roles(...TENANT_ROLES)
@Controller('attributes')
export class AttributesController {
  constructor(private readonly items: ItemAttributesService) {}

  @Post(':feature/missing')
  @HttpCode(200)
  missing(@Req() req: Request, @Param('feature') feature: string, @Body() body: unknown) {
    return this.items.missing(who(req), feature, body);
  }

  @Get(':feature/:contentId')
  get(@Req() req: Request, @Param('feature') feature: string, @Param('contentId') contentId: string) {
    return this.items.get(who(req), feature, contentId);
  }

  @Put(':feature/:contentId')
  put(@Req() req: Request, @Param('feature') feature: string, @Param('contentId') contentId: string, @Body() body: unknown) {
    return this.items.put(who(req), feature, contentId, body);
  }

  @Post(':feature/:contentId/check')
  @HttpCode(200)
  check(@Req() req: Request, @Param('feature') feature: string, @Param('contentId') contentId: string) {
    return this.items.check(who(req), feature, contentId);
  }
}
