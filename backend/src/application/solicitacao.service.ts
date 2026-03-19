import { Injectable } from '@nestjs/common';
import { SolicitacaoRepository } from '../infra/repositories/solicitacao.repository';
import { AiService } from '../infra/ai/ai.service';
import type { CreateSolicitacaoDto } from './dto/create-solicitacao.dto';
import type { SolicitacaoEntity } from '../domain/entities/solicitacao.entity';

/**
 * Use Case: criar solicitação com análise de IA.
 * Orquestra repositório e AiService; não conhece HTTP nem Prisma diretamente.
 */
@Injectable()
export class SolicitacaoService {
  constructor(
    private readonly solicitacaoRepository: SolicitacaoRepository,
    private readonly aiService: AiService,
  ) {}

  async criar(dto: CreateSolicitacaoDto): Promise<SolicitacaoEntity> {
    const analise = await this.aiService.analisarRelato(dto.titulo, dto.descricao);
    return this.solicitacaoRepository.create({
      titulo: dto.titulo,
      descricao: dto.descricao,
      localizacao: dto.localizacao,
      categoria: analise.categoria,
      prioridade: analise.prioridade,
      resumo_tecnico: analise.resumo_tecnico,
      status: 'aberta',
    });
  }

  async listar(): Promise<SolicitacaoEntity[]> {
    return this.solicitacaoRepository.findAll();
  }

  /**
   * Reprocessa a análise de IA para uma solicitação existente e atualiza categoria, prioridade e resumo técnico.
   */
  async reprocessar(id: string): Promise<SolicitacaoEntity> {
    const existente = await this.solicitacaoRepository.findById(id);
    if (!existente) {
      throw new Error('Solicitação não encontrada');
    }
    const analise = await this.aiService.analisarRelato(existente.titulo, existente.descricao);
    return this.solicitacaoRepository.updateAnalise(id, {
      categoria: analise.categoria,
      prioridade: analise.prioridade,
      resumo_tecnico: analise.resumo_tecnico,
    });
  }
}
