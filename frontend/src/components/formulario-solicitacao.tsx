'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, MapPin, Send, FileText, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formularioSolicitacaoSchema, type FormularioSolicitacao } from '@/lib/schema';
import { criarSolicitacao, type Solicitacao } from '@/lib/api';

/**
 * Simula coordenadas a partir do texto de localização (para demonstração).
 * Em produção, poderia usar geocoding ou campo de mapa.
 */
function simularCoordenadas(localizacao: string): string {
  const hash = localizacao.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const lat = -23.5 + (hash % 100) / 1000;
  const lng = -46.6 + (hash % 100) / 1000;
  return `${localizacao} (sim: ${lat.toFixed(4)}, ${lng.toFixed(4)})`;
}

export function FormularioSolicitacao({
  onSucesso,
}: {
  onSucesso?: (solicitacao: Solicitacao) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState<Solicitacao | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<FormularioSolicitacao>({
    resolver: zodResolver(formularioSolicitacaoSchema),
    defaultValues: { titulo: '', descricao: '', localizacao: '' },
  });

  const onSubmit = async (data: FormularioSolicitacao) => {
    setLoading(true);
    setResultado(null);
    try {
      const localizacaoEnviada = simularCoordenadas(data.localizacao);
      const solicitacao = await criarSolicitacao({
        titulo: data.titulo,
        descricao: data.descricao,
        localizacao: localizacaoEnviada,
      });
      setResultado(solicitacao);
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
              <Input
                id="localizacao"
                placeholder="Endereço ou ponto de referência"
                {...register('localizacao')}
                aria-invalid={!!errors.localizacao}
              />
              {errors.localizacao && (
                <p className="text-sm text-destructive" role="alert">
                  {errors.localizacao.message}
                </p>
              )}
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
