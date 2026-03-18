import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormularioSolicitacao } from '../formulario-solicitacao';
import { criarSolicitacao } from '@/lib/api';

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('@/lib/api', () => ({
  criarSolicitacao: jest.fn(),
  listarSolicitacoes: jest.fn().mockResolvedValue([]),
}));

describe('FormularioSolicitacao', () => {
  beforeEach(() => {
    // Autocomplete de endereços: evita chamadas reais em testes.
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    }) as unknown as typeof fetch;
  });

  describe('validação Zod (campos vazios)', () => {
    it('deve exibir mensagens de erro ao enviar com campos vazios', async () => {
      // Arrange
      const user = userEvent.setup();
      render(<FormularioSolicitacao />);

      // Act: submeter sem preencher
      const submitBtn = screen.getByRole('button', { name: /enviar relato/i });
      await user.click(submitBtn);

      // Assert: mensagens de erro do Zod
      await waitFor(() => {
        expect(screen.getByText(/título deve ter ao menos 3 caracteres/i)).toBeInTheDocument();
      });
      expect(screen.getByText(/descrição deve ter ao menos 10 caracteres/i)).toBeInTheDocument();
      expect(screen.getByText(/localização é obrigatória/i)).toBeInTheDocument();
    });
  });

  describe('estado de loading', () => {
    it('deve colocar o botão em estado de loading durante a requisição', async () => {
      // Arrange: API resolve com delay para capturar estado loading
      let resolvePromise: (v: Awaited<ReturnType<typeof criarSolicitacao>>) => void;
      const delayedPromise = new Promise<Awaited<ReturnType<typeof criarSolicitacao>>>((resolve) => {
        resolvePromise = resolve;
      });
      (criarSolicitacao as jest.Mock).mockReturnValue(delayedPromise);

      const user = userEvent.setup();
      render(<FormularioSolicitacao />);

      await user.type(screen.getByLabelText(/título/i), 'Buraco na rua');
      await user.type(
        screen.getByLabelText(/descrição do problema/i),
        'Descrição com mais de dez caracteres aqui.'
      );
      await user.type(screen.getByLabelText(/localização/i), 'Rua das Flores, 100');

      // Act
      await user.click(screen.getByRole('button', { name: /enviar relato/i }));

      // Assert: durante a requisição o botão mostra loading
      expect(screen.getByRole('button', { name: /processando com ia/i })).toBeInTheDocument();

      // Resolve a promise e verifica que o card aparece
      resolvePromise!({
        id: '1',
        titulo: 'Buraco na rua',
        descricao: 'Descrição com mais de dez caracteres aqui.',
        localizacao: 'Rua das Flores, 100',
        categoria: 'Via Pública',
        prioridade: 'Alta',
        resumo_tecnico: 'Resumo.',
        status: 'aberta',
        createdAt: new Date().toISOString(),
      });
      await waitFor(() => {
        expect(screen.getByText(/resultado da análise de ia/i)).toBeInTheDocument();
      });
      expect(screen.getByRole('button', { name: /enviar relato/i })).toBeInTheDocument();
    });
  });
});
