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

describe('Localização (autocomplete)', () => {
  it('deve anexar coordenadas ao enviar quando sugestão é selecionada', async () => {
    (criarSolicitacao as jest.Mock).mockResolvedValue({
      id: '1',
      titulo: 'T',
      descricao: 'D',
      localizacao: 'x',
      categoria: 'Via Pública',
      prioridade: 'Média',
      resumo_tecnico: 'R',
      status: 'aberta',
      createdAt: new Date().toISOString(),
    });

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [
          { label: 'Av. Paulista, São Paulo - SP, Brasil', lat: -23.5614, lng: -46.6559 },
        ],
      }),
    }) as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<FormularioSolicitacao />);

    await user.type(screen.getByLabelText(/título/i), 'Buraco');
    await user.type(
      screen.getByLabelText(/descrição do problema/i),
      'Descrição com mais de dez caracteres.'
    );

    const loc = screen.getByLabelText(/localização/i);
    await user.type(loc, 'Av. Pau');

    // Aguarda aparecer a sugestão e clica nela
    await waitFor(() => {
      expect(screen.getByText(/av\. paulista/i)).toBeInTheDocument();
    });
    await user.click(screen.getByText(/av\. paulista/i));

    await user.click(screen.getByRole('button', { name: /enviar relato/i }));

    await waitFor(() => {
      expect(criarSolicitacao).toHaveBeenCalled();
    });

    const payload = (criarSolicitacao as jest.Mock).mock.calls[0][0] as { localizacao: string };
    expect(payload.localizacao).toContain('(coords:');
    expect(payload.localizacao).toContain('-23.56140');
    expect(payload.localizacao).toContain('-46.65590');
  });
});

