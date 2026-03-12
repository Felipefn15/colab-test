import type { AnaliseIASchema, PrioridadeIA } from './analise-ia.types';
import { PRIORIDADES_VALIDAS } from './analise-ia.types';

/**
 * Lógica pura de processamento do retorno da IA (JSON).
 * Extraída para permitir testes unitários sem depender da API.
 */
export function parseAndValidate(raw: string): AnaliseIASchema | null {
  try {
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    const obj = JSON.parse(cleaned) as Record<string, unknown>;
    const categoria = typeof obj.categoria === 'string' ? obj.categoria : 'Outros';
    const prioridade = normalizePrioridade(obj.prioridade);
    const resumo_tecnico = typeof obj.resumo_tecnico === 'string' ? obj.resumo_tecnico : raw;
    return { categoria, prioridade, resumo_tecnico };
  } catch {
    return null;
  }
}

export function normalizePrioridade(value: unknown): PrioridadeIA {
  if (typeof value !== 'string') return 'Média';
  const normalized = value.trim();
  if (PRIORIDADES_VALIDAS.includes(normalized as PrioridadeIA)) return normalized as PrioridadeIA;
  const lower = normalized.toLowerCase();
  if (lower.includes('alta')) return 'Alta';
  if (lower.includes('baixa')) return 'Baixa';
  return 'Média';
}

export function getFallbackResumo(text: string): string {
  return `Solicitação registrada: ${text.slice(0, 200)}${text.length > 200 ? '...' : ''}. (Análise automática indisponível.)`;
}
