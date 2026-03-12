/**
 * Entidade de domínio: Solicitacao
 * Representa uma solicitação de zeladoria sem dependências de infraestrutura.
 */
export type Prioridade = 'Baixa' | 'Média' | 'Alta';

export interface SolicitacaoEntity {
  id: string;
  titulo: string;
  descricao: string;
  localizacao: string;
  categoria: string;
  prioridade: Prioridade;
  resumo_tecnico: string;
  status: string;
  createdAt: Date;
}

export interface SolicitacaoCreateInput {
  titulo: string;
  descricao: string;
  localizacao: string;
  categoria: string;
  prioridade: Prioridade;
  resumo_tecnico: string;
  status?: string;
}
