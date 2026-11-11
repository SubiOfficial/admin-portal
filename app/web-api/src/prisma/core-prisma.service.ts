import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@aiqmate/core-db';

/**
 * The mobile api-service's tables, READ-ONLY (ADR-015 §2). Only find/count queries are made through
 * this client; production connects it with a SELECT-only role, so a write would fail anyway.
 */
@Injectable()
export class CorePrisma extends PrismaClient implements OnModuleDestroy {
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
