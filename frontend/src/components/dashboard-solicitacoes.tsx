'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, MapPin, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { listarSolicitacoes, reprocessarAnalise, type Solicitacao } from '@/lib/api';

export function DashboardSolicitacoes({ refreshTrigger = 0 }: { refreshTrigger?: number }) {
  const [items, setItems] = useState<Solicitacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listarSolicitacoes()
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Erro ao carregar');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshTrigger]);

  const refresh = () => {
    setLoading(true);
    setError(null);
    listarSolicitacoes()
      .then(setItems)
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro'))
      .finally(() => setLoading(false));
  };

  if (error) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={refresh}
            className="mt-2 text-sm text-primary hover:underline"
          >
            Tentar novamente
          </button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-lg">Chamados criados</CardTitle>
        {loading ? (
          <span className="text-sm text-muted-foreground">Carregando...</span>
        ) : (
          <span className="text-sm text-muted-foreground">{items.length} solicitações</span>
        )}
      </CardHeader>
      <CardContent>
        {items.length === 0 && !loading ? (
          <p className="text-sm text-muted-foreground">Nenhuma solicitação ainda.</p>
        ) : (
          <ul className="space-y-3">
            {items.map((s) => (
              <li key={s.id}>
                <SolicitacaoCard
                  solicitacao={s}
                  onReprocessar={async () => {
                    const atualizado = await reprocessarAnalise(s.id);
                    setItems((prev) =>
                      prev.map((i) => (i.id === atualizado.id ? atualizado : i))
                    );
                    toast.success('Análise de IA atualizada.');
                  }}
                  onError={(msg) => toast.error(msg)}
                />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function SolicitacaoCard({
  solicitacao,
  onReprocessar,
  onError,
}: {
  solicitacao: Solicitacao;
  onReprocessar: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [reprocessando, setReprocessando] = useState(false);
  const prioridadeColor =
    solicitacao.prioridade === 'Alta'
      ? 'text-destructive'
      : solicitacao.prioridade === 'Média'
        ? 'text-amber-600'
        : 'text-muted-foreground';

  const handleReprocessar = async () => {
    setReprocessando(true);
    try {
      await onReprocessar();
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Erro ao reprocessar.');
    } finally {
      setReprocessando(false);
    }
  };

  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium truncate">{solicitacao.titulo}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{solicitacao.localizacao}</span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2">
            {solicitacao.resumo_tecnico}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={`text-xs font-medium ${prioridadeColor}`}>
            {solicitacao.prioridade}
          </span>
          <span className="rounded bg-primary/10 px-2 py-0.5 text-xs text-primary">
            {solicitacao.categoria}
          </span>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {new Date(solicitacao.createdAt).toLocaleString('pt-BR')} · {solicitacao.status}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={handleReprocessar}
          disabled={reprocessando}
        >
          {reprocessando ? (
            <>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              Reprocessando...
            </>
          ) : (
            <>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Reprocessar análise
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
