import { z } from 'zod';

/**
 * DTO e validação Zod para criação de solicitação.
 * Usado no controller e reutilizável em testes.
 */
export const createSolicitacaoSchema = z.object({
  titulo: z.string().min(3, 'Título deve ter ao menos 3 caracteres').max(200),
  descricao: z.string().min(10, 'Descrição deve ter ao menos 10 caracteres').max(2000),
  localizacao: z.string().min(3, 'Localização é obrigatória').max(500),
});

export type CreateSolicitacaoDto = z.infer<typeof createSolicitacaoSchema>;
