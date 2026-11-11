import { Global, Module } from '@nestjs/common';
import { CorePrisma } from './core-prisma.service';
import { WebPrisma } from './web-prisma.service';

@Global()
@Module({ providers: [WebPrisma, CorePrisma], exports: [WebPrisma, CorePrisma] })
export class PrismaModule {}
