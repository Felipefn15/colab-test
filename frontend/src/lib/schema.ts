import { z } from 'zod';

/**
 * Schema Zod compartilhado com o backend para o formulário de solicitação.
 * Localização: texto livre; coordenadas podem ser simuladas no envio se necessário.
 */
export const formularioSolicitacaoSchema = z.object({
  titulo: z.string().min(3, 'Título deve ter ao menos 3 caracteres').max(200),
  descricao: z.string().min(10, 'Descrição deve ter ao menos 10 caracteres').max(2000),
  localizacao: z.string().min(3, 'Localização é obrigatória').max(500),
});

export type FormularioSolicitacao = z.infer<typeof formularioSolicitacaoSchema>;
