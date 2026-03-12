import { Module } from '@nestjs/common';
import { PrismaModule } from './infra/prisma/prisma.module';
import { SolicitacaoModule } from './solicitacao/solicitacao.module';

@Module({
  imports: [PrismaModule, SolicitacaoModule],
})
export class AppModule {}
