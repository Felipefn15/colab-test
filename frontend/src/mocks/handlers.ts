/**
 * Handlers MSW para interceptar chamadas à API.
 * Uso: em testes E2E ou com setupWorker (browser).
 * Nos testes Jest usamos jest.mock('@/lib/api') para evitar dependência de msw/node.
 */
import { http, HttpResponse } from 'msw';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export const handlers = [
  http.post(`${API_URL}/solicitacoes`, async ({ request }) => {
    const body = (await request.json()) as {
      titulo: string;
      descricao: string;
      localizacao: string;
    };
    return HttpResponse.json(
      {
        id: 'mock-id-123',
        titulo: body.titulo,
        descricao: body.descricao,
        localizacao: body.localizacao,
        categoria: 'Via Pública',
        prioridade: 'Alta',
        resumo_tecnico: 'Solicitação registrada para intervenção na via.',
        status: 'aberta',
        createdAt: new Date().toISOString(),
      },
      { status: 201 }
    );
  }),
  http.get(`${API_URL}/solicitacoes`, () => {
    return HttpResponse.json([]);
  }),
];
