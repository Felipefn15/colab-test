import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import type { SolicitacaoCreateInput, SolicitacaoEntity } from '../../domain/entities/solicitacao.entity';

/**
 * Repository: única responsabilidade de persistência de Solicitacao.
 * Abstrai o Prisma para que o domínio não dependa do ORM.
 */
@Injectable()
export class SolicitacaoRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: SolicitacaoCreateInput): Promise<SolicitacaoEntity> {
    const row = await this.prisma.solicitacao.create({
      data: {
        titulo: input.titulo,
        descricao: input.descricao,
        localizacao: input.localizacao,
        categoria: input.categoria,
        prioridade: input.prioridade,
        resumo_tecnico: input.resumo_tecnico,
        status: input.status ?? 'aberta',
      },
    });
    return this.toEntity(row);
  }

  async findAll(): Promise<SolicitacaoEntity[]> {
    const rows = await this.prisma.solicitacao.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => this.toEntity(r));
  }

  async findById(id: string): Promise<SolicitacaoEntity | null> {
    const row = await this.prisma.solicitacao.findUnique({ where: { id } });
    return row ? this.toEntity(row) : null;
  }

  async updateAnalise(
    id: string,
    data: { categoria: string; prioridade: string; resumo_tecnico: string },
  ): Promise<SolicitacaoEntity> {
    const row = await this.prisma.solicitacao.update({
      where: { id },
      data,
    });
    return this.toEntity(row);
  }

  private toEntity(row: {
    id: string;
    titulo: string;
    descricao: string;
    localizacao: string;
    categoria: string;
    prioridade: string;
    resumo_tecnico: string;
    status: string;
    createdAt: Date;
  }): SolicitacaoEntity {
    return {
      id: row.id,
      titulo: row.titulo,
      descricao: row.descricao,
      localizacao: row.localizacao,
      categoria: row.categoria,
      prioridade: row.prioridade as SolicitacaoEntity['prioridade'],
      resumo_tecnico: row.resumo_tecnico,
      status: row.status,
      createdAt: row.createdAt,
    };
  }
}
