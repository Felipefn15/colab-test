/**
 * Tipos para o retorno estruturado da IA (Structured Output / JSON Mode).
 * Garante contrato claro entre o AiService e os consumidores.
 */
export type PrioridadeIA = 'Baixa' | 'Média' | 'Alta';

export interface AnaliseIASchema {
  categoria: string;
  prioridade: PrioridadeIA;
  resumo_tecnico: string;
}

export const PRIORIDADES_VALIDAS: PrioridadeIA[] = ['Baixa', 'Média', 'Alta'];
