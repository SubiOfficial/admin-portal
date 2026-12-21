import { Controller, Get, Res } from '@nestjs/common';
import { Response } from 'express';
import { Public } from '../auth/decorators';
import { CorePrisma } from '../prisma/core-prisma.service';
import { WebPrisma } from '../prisma/web-prisma.service';

/** GET /api/v1/web-api/health: can web-api reach its own schema and the core tables? No secrets. */
@Controller('web-api')
export class HealthController {
  constructor(
    private readonly web: WebPrisma,
    private readonly core: CorePrisma,
  ) {}

  @Public()
  @Get('health')
  async health(@Res({ passthrough: true }) res: Response) {
    const [web, core] = await Promise.all([
      ping('web', () => this.web.$queryRawUnsafe('SELECT 1')),
      ping('core', () => this.core.$queryRawUnsafe('SELECT 1')),
    ]);
    const ok = web === 'ok' && core === 'ok';
    if (!ok) res.status(503);
    return { status: ok ? 'ok' : 'degraded', web, core };
  }
}

async function ping(label: string, query: () => Promise<unknown>): Promise<string> {
  try {
    await query();
    return 'ok';
  } catch (e: any) {
    console.error(`[health] ${label} failed:`, e.message);
    return `error: ${e.message}`;
  }
}
