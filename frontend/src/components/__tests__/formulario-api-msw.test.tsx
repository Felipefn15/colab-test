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

const mockSolicitacao = {
  id: 'mock-id-123',
  titulo: 'Buraco na via',
  descricao: 'Buraco grande atrapalhando a passagem.',
  localizacao: 'Rua Central, 50',
  categoria: 'Via Pública',
  prioridade: 'Alta' as const,
  resumo_tecnico: 'Solicitação registrada para intervenção na via.',
  status: 'aberta',
  createdAt: new Date().toISOString(),
};

/**
 * Integração Frontend-API: simula resposta bem-sucedida (equivalente a MSW)
 * e verifica se o card "Resultado da Análise de IA" é renderizado.
 */
describe('FormularioSolicitacao + API (mock)', () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    }) as unknown as typeof fetch;
  });

  it('deve exibir card "Resultado da Análise de IA" após resposta bem-sucedida', async () => {
    // Arrange: mock da API (simula MSW com resposta 201)
    (criarSolicitacao as jest.Mock).mockResolvedValue(mockSolicitacao);
    const user = userEvent.setup();
    render(<FormularioSolicitacao />);

    await user.type(screen.getByLabelText(/título/i), 'Buraco na via');
    await user.type(
      screen.getByLabelText(/descrição do problema/i),
      'Buraco grande atrapalhando a passagem.'
    );
    await user.type(screen.getByLabelText(/localização/i), 'Rua Central, 50');

    // Act
    await user.click(screen.getByRole('button', { name: /enviar relato/i }));

    // Assert: card de confirmação / resultado da IA é renderizado
    await waitFor(() => {
      expect(screen.getByText(/resultado da análise de ia/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Via Pública')).toBeInTheDocument();
    expect(screen.getByText('Alta')).toBeInTheDocument();
    expect(
      screen.getByText(/solicitação registrada para intervenção na via/i)
    ).toBeInTheDocument();
  });

  it('deve exibir estado de erro quando a API falha', async () => {
    // Arrange: API rejeita
    (criarSolicitacao as jest.Mock).mockRejectedValue(new Error('Erro interno'));
    const user = userEvent.setup();
    render(<FormularioSolicitacao />);

    await user.type(screen.getByLabelText(/título/i), 'Buraco na via');
    await user.type(
      screen.getByLabelText(/descrição do problema/i),
      'Descrição com mais de dez caracteres.'
    );
    await user.type(screen.getByLabelText(/localização/i), 'Rua X');

    // Act
    await user.click(screen.getByRole('button', { name: /enviar relato/i }));

    // Assert: toast.error é chamado (erro tratado)
    await waitFor(() => {
      const { toast } = require('sonner');
      expect(toast.error).toHaveBeenCalled();
    });
  });
});
