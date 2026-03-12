import { Test, TestingModule } from '@nestjs/testing';
import { AiService } from './ai.service';
import type { AnaliseIASchema } from '../../domain/ai/analise-ia.types';

// Mock da API Gemini: referência compartilhada para o jest.fn() (evita hoisting)
const mockRef = { generateContent: jest.fn() };
jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
    getGenerativeModel: jest.fn().mockReturnValue({
      generateContent: (...args: unknown[]) => mockRef.generateContent(...args),
    }),
  })),
}));

function getMockGenerateContent() {
  return mockRef.generateContent;
}

describe('AiService (unitário)', () => {
  let service: AiService;
  const originalEnv = process.env.GEMINI_API_KEY;

  beforeAll(async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const module: TestingModule = await Test.createTestingModule({
      providers: [AiService],
    }).compile();
    service = module.get(AiService);
  });

  afterAll(() => {
    process.env.GEMINI_API_KEY = originalEnv;
  });

  beforeEach(() => {
    getMockGenerateContent().mockReset();
  });

  describe('envio do prompt', () => {
    it('deve enviar título e descrição no prompt para a IA', async () => {
      // Arrange
      const titulo = 'Buraco na via';
      const descricao = 'Buraco grande na Rua X, atrapalha passagem.';
      const expectedPrompt = `Título: ${titulo}\nDescrição: ${descricao}`;
      getMockGenerateContent().mockResolvedValue({
        response: {
          text: () =>
            JSON.stringify({
              categoria: 'Via Pública',
              prioridade: 'Alta',
              resumo_tecnico: 'Buraco na via.',
            }),
        },
      });

      // Act
      await service.analisarRelato(titulo, descricao);

      // Assert
      expect(getMockGenerateContent()).toHaveBeenCalledTimes(1);
      expect(getMockGenerateContent()).toHaveBeenCalledWith(expectedPrompt);
    });
  });

  describe('JSON malformado', () => {
    it('deve tratar graciosamente quando a IA retorna JSON malformado (retorna fallback, não lança)', async () => {
      // Arrange
      getMockGenerateContent().mockResolvedValue({
        response: { text: () => 'isso não é json { categoria: invalido' },
      });

      // Act
      const result = await service.analisarRelato('Título', 'Descrição longa aqui.');

      // Assert: não lança; retorna fallback com categoria "Outros" e prioridade "Média"
      expect(result).toBeDefined();
      expect(result.categoria).toBe('Outros');
      expect(result.prioridade).toBe('Média');
      expect(result.resumo_tecnico).toContain('(Análise automática indisponível.)');
    });

    it('deve tratar graciosamente quando a IA retorna string vazia', async () => {
      // Arrange
      getMockGenerateContent().mockResolvedValue({
        response: { text: () => '' },
      });

      // Act
      const result = await service.analisarRelato('Título', 'Descrição.');

      // Assert
      expect(result.categoria).toBe('Outros');
      expect(result.prioridade).toBe('Média');
    });
  });

  describe('Structured Output validado (Zod/parser)', () => {
    it('deve retornar objeto com categoria, prioridade e resumo_tecnico quando a IA devolve JSON válido', async () => {
      // Arrange
      const payload: AnaliseIASchema = {
        categoria: 'Iluminação Pública',
        prioridade: 'Baixa',
        resumo_tecnico: 'Poste com lâmpada queimada. Endereço: Rua Y.',
      };
      getMockGenerateContent().mockResolvedValue({
        response: { text: () => JSON.stringify(payload) },
      });

      // Act
      const result = await service.analisarRelato('Lâmpada queimada', 'Poste na Rua Y apagado.');

      // Assert: Structured Output validado pelo parser (contrato Zod-like)
      expect(result).toEqual(payload);
      expect(result.categoria).toBe('Iluminação Pública');
      expect(result.prioridade).toBe('Baixa');
      expect(result.resumo_tecnico).toBe(payload.resumo_tecnico);
    });

    it('deve normalizar prioridade inválida para Média (parser)', async () => {
      // Arrange: IA devolve prioridade fora do enum
      getMockGenerateContent().mockResolvedValue({
        response: {
          text: () =>
            JSON.stringify({
              categoria: 'Outros',
              prioridade: 'Urgente',
              resumo_tecnico: 'Resumo.',
            }),
        },
      });

      // Act
      const result = await service.analisarRelato('Título', 'Descrição suficiente.');

      // Assert: parser normaliza para Média
      expect(result.prioridade).toBe('Média');
    });
  });

  describe('falha na chamada à API', () => {
    it('deve retornar fallback quando generateContent lança', async () => {
      // Arrange
      getMockGenerateContent().mockRejectedValue(new Error('Network error'));

      // Act
      const result = await service.analisarRelato('Título', 'Descrição.');

      // Assert
      expect(result.categoria).toBe('Outros');
      expect(result.prioridade).toBe('Média');
      expect(result.resumo_tecnico).toContain('(Análise automática indisponível.)');
    });
  });
});
