'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, MapPin, Send, FileText, type LucideIcon, Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formularioSolicitacaoSchema, type FormularioSolicitacao } from '@/lib/schema';
import { criarSolicitacao, type Solicitacao } from '@/lib/api';

type Suggestion = { label: string; lat: number; lng: number };

function formatarLocalizacao(localizacao: string, coords?: { lat: number; lng: number }): string {
  if (!coords) return localizacao;
  return `${localizacao} (coords: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`;
}

async function buscarEnderecos(q: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const url = `/api/enderecos?q=${encodeURIComponent(q)}&limit=6`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const json = (await res.json()) as { items?: Suggestion[] };
  return Array.isArray(json.items) ? json.items : [];
}

export function FormularioSolicitacao({
  onSucesso,
}: {
  onSucesso?: (solicitacao: Solicitacao) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState<Solicitacao | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selected, setSelected] = useState<Suggestion | null>(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
    setValue,
  } = useForm<FormularioSolicitacao>({
    resolver: zodResolver(formularioSolicitacaoSchema),
    defaultValues: { titulo: '', descricao: '', localizacao: '' },
  });

  const localizacao = watch('localizacao');

  const localizacaoQuery = useMemo(() => (localizacao ?? '').trim(), [localizacao]);

  useEffect(() => {
    // Se o usuário editou manualmente após escolher uma sugestão, invalida seleção.
    if (selected && localizacaoQuery !== selected.label) {
      setSelected(null);
    }
  }, [localizacaoQuery, selected]);

  useEffect(() => {
    if (localizacaoQuery.length < 3) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      abortRef.current?.abort();
      abortRef.current = null;
      return;
    }

    setLoadingSuggestions(true);
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    const t = window.setTimeout(() => {
      buscarEnderecos(localizacaoQuery, controller.signal)
        .then((items) => setSuggestions(items))
        .catch(() => setSuggestions([]))
        .finally(() => setLoadingSuggestions(false));
    }, 300);

    return () => {
      window.clearTimeout(t);
      controller.abort();
    };
  }, [localizacaoQuery]);

  const onSubmit = async (data: FormularioSolicitacao) => {
    setLoading(true);
    setResultado(null);
    try {
      const coords = selected ? { lat: selected.lat, lng: selected.lng } : undefined;
      const localizacaoEnviada = formatarLocalizacao(data.localizacao, coords);
      const solicitacao = await criarSolicitacao({
        titulo: data.titulo,
        descricao: data.descricao,
        localizacao: localizacaoEnviada,
      });
      setResultado(solicitacao);
      setSuggestions([]);
      setSelected(null);
      reset();
      toast.success('Solicitação criada com sucesso!');
      onSucesso?.(solicitacao);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Erro ao enviar. Tente novamente.';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Novo relato
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="titulo">Título</Label>
              <Input
                id="titulo"
                placeholder="Ex.: Buraco na via"
                {...register('titulo')}
                aria-invalid={!!errors.titulo}
              />
              {errors.titulo && (
                <p className="text-sm text-destructive" role="alert">
                  {errors.titulo.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="descricao">Descrição do problema</Label>
              <Textarea
                id="descricao"
                placeholder="Descreva o problema com o máximo de detalhes possível..."
                rows={4}
                {...register('descricao')}
                aria-invalid={!!errors.descricao}
              />
              {errors.descricao && (
                <p className="text-sm text-destructive" role="alert">
                  {errors.descricao.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="localizacao" className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                Localização
              </Label>
              <div className="relative">
                <Input
                  id="localizacao"
                  placeholder="Digite um endereço para buscar sugestões..."
                  autoComplete="off"
                  {...register('localizacao')}
                  aria-invalid={!!errors.localizacao}
                />
                {loadingSuggestions && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                  </div>
                )}

                {suggestions.length > 0 && (
                  <div className="absolute z-50 mt-2 w-full overflow-hidden rounded-md border bg-card text-card-foreground shadow-lg">
                    <ul className="max-h-56 overflow-auto py-1 text-sm">
                      {suggestions.map((s) => {
                        const isSelected = selected?.label === s.label;
                        return (
                          <li key={`${s.label}-${s.lat}-${s.lng}`}>
                            <button
                              type="button"
                              className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-accent focus:bg-accent focus:outline-none"
                              onClick={() => {
                                setSelected(s);
                                setValue('localizacao', s.label, { shouldValidate: true });
                                setSuggestions([]);
                              }}
                            >
                              <span className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground">
                                {isSelected ? <Check className="h-4 w-4" /> : null}
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate">{s.label}</span>
                                <span className="block text-xs text-muted-foreground">
                                  {s.lat.toFixed(5)}, {s.lng.toFixed(5)}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
              {errors.localizacao && (
                <p className="text-sm text-destructive" role="alert">
                  {errors.localizacao.message}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Dica: selecione uma sugestão para anexar coordenadas automaticamente.
              </p>
            </div>
            <Button type="submit" disabled={loading} className="w-full sm:w-auto">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processando com IA...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Enviar relato
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </form>

      {resultado && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              Resultado da Análise de IA
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <ResultadoItem
                label="Categoria"
                value={resultado.categoria}
                icon={FileText}
              />
              <ResultadoItem
                label="Prioridade"
                value={resultado.prioridade}
                icon={MapPin}
                prioridade={resultado.prioridade}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-muted-foreground">Resumo técnico</Label>
              <p className="text-sm rounded-md bg-muted/50 p-3">{resultado.resumo_tecnico}</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ResultadoItem({
  label,
  value,
  icon: Icon,
  prioridade,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  prioridade?: string;
}) {
  const prioridadeClass =
    prioridade === 'Alta'
      ? 'text-destructive font-medium'
      : prioridade === 'Média'
        ? 'text-amber-600 dark:text-amber-400'
        : '';
  return (
    <div className="flex items-center gap-2 rounded-md border bg-card p-3">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={prioridadeClass}>{value}</p>
      </div>
    </div>
  );
}
