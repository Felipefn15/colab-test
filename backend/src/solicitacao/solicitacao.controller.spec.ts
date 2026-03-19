import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../app.module';
import { AiService } from '../infra/ai/ai.service';
import { SolicitacaoRepository } from '../infra/repositories/solicitacao.repository';
import type { AnaliseIASchema } from '../domain/ai/analise-ia.types';
import type { SolicitacaoEntity } from '../domain/entities/solicitacao.entity';
import { ZodExceptionFilter } from '../infra/filters/zod.exception-filter';

const analiseFake: AnaliseIASchema = {
  categoria: 'Via Pública',
  prioridade: 'Alta',
  resumo_tecnico: 'Solicitação de teste para intervenção na via.',
};

const store: SolicitacaoEntity[] = [];
const mockRepo = {
  create: jest.fn(async (input: Parameters<SolicitacaoRepository['create']>[0]) => {
    const entity: SolicitacaoEntity = {
      id: `mock-${Date.now()}`,
      ...input,
      prioridade: input.prioridade as SolicitacaoEntity['prioridade'],
      status: input.status ?? 'aberta',
      createdAt: new Date(),
    };
    store.push(entity);
    return entity;
  }),
  findAll: jest.fn(async () => [...store]),
  findById: jest.fn(async (id: string) => store.find((e) => e.id === id) ?? null),
  updateAnalise: jest.fn(
    async (
      id: string,
      data: { categoria: string; prioridade: string; resumo_tecnico: string },
    ) => {
      const idx = store.findIndex((e) => e.id === id);
      if (idx < 0) throw new Error('Solicitação não encontrada');
      const updated: SolicitacaoEntity = {
        ...store[idx],
        ...data,
        prioridade: data.prioridade as SolicitacaoEntity['prioridade'],
      };
      store[idx] = updated;
      return updated;
    },
  ),
};

describe('SolicitacaoController (integração)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    store.length = 0;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AiService)
      .useValue({
        analisarRelato: jest.fn().mockResolvedValue(analiseFake),
      })
      .overrideProvider(SolicitacaoRepository)
      .useValue(mockRepo)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new ZodExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /solicitacoes deve retornar 201 e payload com categoria e prioridade', async () => {
    // Arrange
    const body = {
      titulo: 'Buraco na rua',
      descricao: 'Tem um buraco grande na frente do número 100.',
      localizacao: 'Rua das Flores, 100',
    };

    // Act
    const { status, body: res } = await request(app.getHttpServer())
      .post('/solicitacoes')
      .send(body);

    // Assert
    expect(status).toBe(201);
    expect(res).toHaveProperty('id');
    expect(res).toHaveProperty('categoria');
    expect(res).toHaveProperty('prioridade');
    expect(res.categoria).toBe(analiseFake.categoria);
    expect(res.prioridade).toBe(analiseFake.prioridade);
    expect(res.titulo).toBe(body.titulo);
    expect(res.descricao).toBe(body.descricao);
    expect(res.localizacao).toBe(body.localizacao);
    expect(res.resumo_tecnico).toBe(analiseFake.resumo_tecnico);
    expect(res.status).toBe('aberta');
    expect(res).toHaveProperty('createdAt');
  });

  it('POST /solicitacoes com dados inválidos deve retornar 400', async () => {
    const { status } = await request(app.getHttpServer())
      .post('/solicitacoes')
      .send({
        titulo: 'Ab', // menos de 3 caracteres
        descricao: 'Curta',
        localizacao: 'Rua X',
      });
    expect(status).toBe(400);
  });

  it('GET /solicitacoes deve retornar lista', async () => {
    const { status, body } = await request(app.getHttpServer()).get('/solicitacoes');
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });

  it('PATCH /solicitacoes/:id/reprocessar deve atualizar categoria, prioridade e resumo', async () => {
    const { body: created } = await request(app.getHttpServer())
      .post('/solicitacoes')
      .send({
        titulo: 'Poste caído',
        descricao: 'Poste na via bloqueando a passagem.',
        localizacao: 'Rua X, 1',
      });
    expect(created.id).toBeDefined();

    const { status, body: updated } = await request(app.getHttpServer())
      .patch(`/solicitacoes/${created.id}/reprocessar`);

    expect(status).toBe(200);
    expect(updated.id).toBe(created.id);
    expect(updated.categoria).toBe(analiseFake.categoria);
    expect(updated.prioridade).toBe(analiseFake.prioridade);
    expect(updated.resumo_tecnico).toBe(analiseFake.resumo_tecnico);
  });

  it('PATCH /solicitacoes/:id/reprocessar com id inexistente deve retornar 404', async () => {
    const { status } = await request(app.getHttpServer()).patch(
      '/solicitacoes/id-inexistente/reprocessar',
    );
    expect(status).toBe(404);
  });
});
