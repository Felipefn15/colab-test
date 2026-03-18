# Desafio Técnico: Colab - Zeladoria Inteligente com IA

## 1. Contexto do Cenário

O Colab conecta cidadãos ao governo para resolver problemas urbanos. Um dos maiores gargalos das prefeituras é a triagem manual de milhares de solicitações diárias. Uma descrição vaga como "Tem um buraco aqui na frente" precisa ser classificada corretamente (ex: Manutenção de Vias) e priorizada antes de chegar à equipe de obras.

**Sua missão:** Desenvolver uma prova de conceito (PoC) de uma aplicação que utilize Inteligência Artificial Generativa para automatizar a triagem e enriquecer os dados reportados pelo cidadão.

## 2. O Desafio (Escopo)

Você deve criar uma aplicação Fullstack simples composta por:

1. **Frontend:** Uma interface onde o cidadão relata o problema.
2. **Backend:** Uma API que recebe o relato, processa com IA e salva o resultado.
3. **Integração IA:** Um módulo que interpreta o texto livre e devolve dados estruturados.

## 3. Requisitos Técnicos Obrigatórios

### Frontend (Cidadão):

- Desenvolvido em React.js ou Next.js utilizando TypeScript.
- Formulário simples contendo: Título, Descrição do problema e Localização (campo de texto ou coordenadas simuladas).
- Feedback visual de carregamento (enquanto a IA processa) e confirmação de sucesso.

### Backend (API):

- Desenvolvido em Node.js/NestJS.
- Deve expor um endpoint (REST) para receber a solicitação.
- **Integração com LLM:** Embora nossa stack oficial utilize AWS Bedrock, para esta PoC você tem liberdade para utilizar APIs gratuitas ou em tier de teste. O objetivo é avaliar como você orquestra a chamada e trata o retorno, não o modelo em si.
- **Banco de Dados:** Salvar a solicitação processada em PostgreSQL ou MongoDB.

### Integração com IA:

A IA deve retornar estritamente um JSON (independente do texto de entrada) contendo:

- Categoria sugerida (ex: Iluminação, Via Pública, Saneamento);
- Prioridade baseada na gravidade do texto (Baixa, Média, Alta);
- Resumo técnico (uma reescrita formal e impessoal do problema para o gestor público).

**Sugestões Gratuitas/Free Tier:**

- **Google Gemini API** (via Google AI Studio): Possui um free tier generoso para testes.
- **Groq Cloud:** Oferece acesso gratuito e extremamente rápido a modelos open-source (como Llama 3 e Mixtral), ideal para demonstrar performance.

### Diferenciais:

- Validação de dados (ex: Zod).
- Cobertura de testes (Unitários ou Integração).
- Dockerização da aplicação.

## 4. O que será avaliado?

Este case foi desenhado para validar as competências descritas na nossa vaga:

1. **Arquitetura e Clean Code:** Como você organiza pastas, separa responsabilidades e lida com a tipagem no TypeScript. Buscamos soluções escaláveis e sustentáveis.
2. **Integração com IA:** Avaliaremos a qualidade do seu prompt para a LLM. Como você garante que a IA não devolva alucinações ou formatos inválidos?
3. **UX/UI:** A interface é amigável e foca no cliente/cidadão?

## 5. Entregáveis

- Link para repositório público (GitHub/GitLab/Bitbucket).

**O README.md do repositório deve incluir:**

- Instruções de como rodar o projeto localmente.
- Explicação da arquitetura: Um parágrafo ou diagrama simples explicando suas escolhas.
- Se utilizou variáveis de ambiente (.env), envie um exemplo ou template.

---

## Implementação desta PoC

### Como rodar localmente

1. **Variáveis de ambiente:**
   - **Backend**: copie `backend/.env.example` para `backend/.env` e (se quiser) preencha:
     - `DATABASE_URL`: conexão PostgreSQL (ex.: `postgresql://colab:colab_secret@localhost:5432/colab_zeladoria`)
     - `GEMINI_API_KEY`: chave do Google AI Studio (opcional; se vazio, a API usa fallback sem chamar a LLM)
   - **Frontend**: crie `frontend/.env.local` com:
     - `NEXT_PUBLIC_API_URL=http://localhost:3001`
   - **Autocomplete de endereços (público)**: o frontend usa o endpoint interno `GET /api/enderecos` (Next Route Handler),
     que consulta o **Nominatim (OpenStreetMap)** para sugerir endereços enquanto você digita.

2. **Com Docker (banco + backend):**
   ```bash
   docker compose up -d postgres
   cd backend && npm install && npx prisma migrate dev && npm run start:dev
   cd frontend && npm install && npm run dev
   ```
   - Backend: http://localhost:3001  
   - Frontend: http://localhost:3000  

3. **Apenas banco com Docker:**
   ```bash
   docker compose up -d postgres
   # Depois, no backend: npx prisma migrate dev && npm run start:dev
   ```

4. **Testes:**
   - Backend: `cd backend && npm test`
   - Frontend: `cd frontend && npm test`

### Estratégia de testes

- **Backend (Jest + Supertest):**
  - **AiService (unitário):** Mock da API Gemini (`@google/generative-ai`); testes de envio do prompt, JSON malformado (fallback gracioso), Structured Output validado pelo parser (Zod-like), e falha de rede.
  - **SolicitacaoController (integração E2E):** `Test.createTestingModule` com mocks de `AiService` e `SolicitacaoRepository`; POST `/solicitacoes` retorna 201 e payload com `categoria` e `prioridade`; POST inválido retorna 400; GET retorna lista.
- **Frontend (Jest + React Testing Library):**
  - **Formulário:** Validação Zod — mensagens de erro ao submeter com campos vazios; estado de loading no botão durante a requisição (mock da API com promise atrasada).
  - **Integração Frontend-API:** Mock do módulo `@/lib/api` (equivalente a simular resposta bem-sucedida); após submit, o card "Resultado da Análise de IA" é renderizado com categoria e prioridade; teste de erro chama `toast.error`.
- **MSW:** Handlers em `frontend/src/mocks/handlers.ts` para POST/GET da API; uso em testes Jest via mock de módulo (evita dependência de `msw/node` no ambiente Node do Jest). O mesmo conjunto de handlers pode ser reutilizado em E2E ou com `setupWorker` no browser.

### Arquitetura (resumo)

- **Backend (NestJS):** Clean Architecture enxuta: **Domain** (entidades e tipos da análise IA), **Application** (DTOs Zod e `SolicitacaoService` como use case), **Infra** (Prisma, `AiService` para LLM, repositório, filtro Zod). O `AiService` isola a integração com a Google Gemini API, usa JSON Mode e trata falhas com fallback (categoria "Outros", prioridade "Média", resumo padrão). A lógica de parsing do JSON da IA ficou em `domain/ai/analise-ia.parser.ts` para testes unitários.
- **Frontend (Next.js App Router):** Formulário com `react-hook-form` + `zod`; localização em texto com simulação de coordenadas no envio; toasts (Sonner) para sucesso/erro; card "Resultado da Análise de IA" após o envio; dashboard listando os chamados.
- **Docker:** `docker-compose` sobe PostgreSQL e o backend; frontend pode rodar local com `npm run dev` apontando para a API.


