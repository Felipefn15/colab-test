const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface CreateSolicitacaoPayload {
  titulo: string;
  descricao: string;
  localizacao: string;
}

export interface Solicitacao {
  id: string;
  titulo: string;
  descricao: string;
  localizacao: string;
  categoria: string;
  prioridade: 'Baixa' | 'Média' | 'Alta';
  resumo_tecnico: string;
  status: string;
  createdAt: string;
}

export async function criarSolicitacao(
  payload: CreateSolicitacaoPayload
): Promise<Solicitacao> {
  const res = await fetch(`${API_URL}/solicitacoes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { message?: string }).message ?? `Erro ${res.status}`);
  }
  return res.json();
}

export async function listarSolicitacoes(): Promise<Solicitacao[]> {
  const res = await fetch(`${API_URL}/solicitacoes`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Erro ${res.status}`);
  return res.json();
}

export async function reprocessarAnalise(id: string): Promise<Solicitacao> {
  const res = await fetch(`${API_URL}/solicitacoes/${id}/reprocessar`, {
    method: 'PATCH',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { message?: string }).message ?? `Erro ${res.status}`);
  }
  return res.json();
}
