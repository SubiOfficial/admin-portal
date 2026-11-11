import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/** The `web` schema: web-api's own tables (ADR-015 §2). Reads and writes. */
@Injectable()
export class WebPrisma extends PrismaClient implements OnModuleDestroy {
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
