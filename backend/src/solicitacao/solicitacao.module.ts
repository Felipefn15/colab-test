import { Module } from '@nestjs/common';
import { SolicitacaoController } from './solicitacao.controller';
import { SolicitacaoService } from '../application/solicitacao.service';
import { SolicitacaoRepository } from '../infra/repositories/solicitacao.repository';
import { AiModule } from '../infra/ai/ai.module';
import { PrismaModule } from '../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule, AiModule],
  controllers: [SolicitacaoController],
  providers: [SolicitacaoService, SolicitacaoRepository],
})
export class SolicitacaoModule {}
