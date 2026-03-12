import {
  parseAndValidate,
  normalizePrioridade,
  getFallbackResumo,
} from './analise-ia.parser';

describe('AnaliseIA Parser (lógica de processamento do resumo da IA)', () => {
  describe('parseAndValidate', () => {
    it('deve retornar objeto com categoria, prioridade e resumo_tecnico para JSON válido', () => {
      const raw = JSON.stringify({
        categoria: 'Via Pública',
        prioridade: 'Alta',
        resumo_tecnico: 'Buraco na via principal requer intervenção.',
      });
      const result = parseAndValidate(raw);
      expect(result).toEqual({
        categoria: 'Via Pública',
        prioridade: 'Alta',
        resumo_tecnico: 'Buraco na via principal requer intervenção.',
      });
    });

    it('deve remover markdown ```json e retornar objeto válido', () => {
      const raw = '```json\n{"categoria":"Iluminação","prioridade":"Média","resumo_tecnico":"Poste apagado."}\n```';
      const result = parseAndValidate(raw);
      expect(result?.categoria).toBe('Iluminação');
      expect(result?.prioridade).toBe('Média');
      expect(result?.resumo_tecnico).toBe('Poste apagado.');
    });

    it('deve retornar null para string que não é JSON válido', () => {
      expect(parseAndValidate('não é json')).toBeNull();
      expect(parseAndValidate('')).toBeNull();
    });

    it('deve usar "Outros" quando categoria não for string', () => {
      const raw = JSON.stringify({
        categoria: 123,
        prioridade: 'Baixa',
        resumo_tecnico: 'Resumo.',
      });
      const result = parseAndValidate(raw);
      expect(result?.categoria).toBe('Outros');
    });

    it('deve normalizar prioridade inválida para Média', () => {
      const raw = JSON.stringify({
        categoria: 'X',
        prioridade: 'Qualquer',
        resumo_tecnico: 'R',
      });
      const result = parseAndValidate(raw);
      expect(result?.prioridade).toBe('Média');
    });
  });

  describe('normalizePrioridade', () => {
    it('deve aceitar Baixa, Média e Alta', () => {
      expect(normalizePrioridade('Baixa')).toBe('Baixa');
      expect(normalizePrioridade('Média')).toBe('Média');
      expect(normalizePrioridade('Alta')).toBe('Alta');
    });
    it('deve mapear texto contendo "alta" para Alta', () => {
      expect(normalizePrioridade('prioridade alta')).toBe('Alta');
    });
    it('deve mapear texto contendo "baixa" para Baixa', () => {
      expect(normalizePrioridade('gravidade baixa')).toBe('Baixa');
    });
    it('deve retornar Média para valor não string', () => {
      expect(normalizePrioridade(null)).toBe('Média');
      expect(normalizePrioridade(1)).toBe('Média');
    });
  });

  describe('getFallbackResumo', () => {
    it('deve incluir trecho do texto e mensagem de indisponibilidade', () => {
      const text = 'Título: Buraco\nDescrição: Na rua X';
      const res = getFallbackResumo(text);
      expect(res).toContain('Solicitação registrada:');
      expect(res).toContain('(Análise automática indisponível.)');
      expect(res).toContain('Buraco');
    });
    it('deve truncar texto longo em 200 caracteres', () => {
      const long = 'a'.repeat(300);
      const res = getFallbackResumo(long);
      expect(res).toContain('...');
      expect(res).toContain('(Análise automática indisponível.)');
      expect(res.length).toBeLessThan(300);
    });
  });
});
