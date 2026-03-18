'use client';

import { useState } from 'react';
import { FormularioSolicitacao } from '@/components/formulario-solicitacao';
import { DashboardSolicitacoes } from '@/components/dashboard-solicitacoes';
import { Building2 } from 'lucide-react';

export default function Home() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  return (
    <main className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      <div className="container mx-auto max-w-3xl px-4 py-10">
        <header className="mb-10 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
            <Building2 className="h-4 w-4" />
            Colab - Zeladoria Inteligente
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">
            Reporte um problema
          </h1>
          <p className="mt-2 text-muted-foreground">
            Descreva o ocorrido. Nossa IA classifica e prioriza para a prefeitura.
          </p>
        </header>

        <section className="mb-10">
          <FormularioSolicitacao onSucesso={() => setRefreshTrigger((k) => k + 1)} />
        </section>

        <section>
          <DashboardSolicitacoes refreshTrigger={refreshTrigger} />
        </section>
      </div>
    </main>
  );
}
