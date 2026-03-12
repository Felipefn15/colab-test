import { formularioSolicitacaoSchema } from './schema';

describe('formularioSolicitacaoSchema', () => {
  it('deve aceitar dados válidos', () => {
    const data = {
      titulo: 'Buraco na via',
      descricao: 'Descrição com mais de dez caracteres para passar.',
      localizacao: 'Rua das Flores, 100',
    };
    const result = formularioSolicitacaoSchema.safeParse(data);
    expect(result.success).toBe(true);
  });

  it('deve rejeitar título com menos de 3 caracteres', () => {
    const result = formularioSolicitacaoSchema.safeParse({
      titulo: 'Ab',
      descricao: 'Descrição longa o suficiente.',
      localizacao: 'Rua X',
    });
    expect(result.success).toBe(false);
  });

  it('deve rejeitar descrição com menos de 10 caracteres', () => {
    const result = formularioSolicitacaoSchema.safeParse({
      titulo: 'Título ok',
      descricao: 'Curta',
      localizacao: 'Rua X',
    });
    expect(result.success).toBe(false);
  });
});
