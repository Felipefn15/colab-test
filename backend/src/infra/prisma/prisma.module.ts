import { Global, Module } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Prisma como singleton global para injeção no Repository.
 */
@Global()
@Module({
  providers: [
    {
      provide: PrismaClient,
      useValue: new PrismaClient(),
    },
  ],
  exports: [PrismaClient],
})
export class PrismaModule {}
