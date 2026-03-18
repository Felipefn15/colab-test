## Colab - Zeladoria Inteligente com IA

Guia para explicação arquitetural e técnica na entrevista.

---

### 1. Visão geral da solução

- **Problema de negócio**: prefeituras recebem milhares de relatos vagos (ex.: "tem um buraco aqui na frente") e precisam classificar, priorizar e formalizar as solicitações para a equipe de zeladoria.
- **Objetivo da PoC**: automatizar a triagem usando IA generativa, devolvendo:
  - `categoria` (Iluminação, Via Pública, Saneamento, Limpeza Urbana, Outros),
  - `prioridade` (Baixa, Média, Alta),
  - `resumo_tecnico` (texto formal para o gestor).
- **Arquitetura**:
  - **Frontend**: Next.js (App Router), TypeScript, Tailwind, shadcn/ui, Lucide, com formulário resiliente, feedback de loading/erro e dashboard de chamados.
  - **Backend**: NestJS, Prisma, PostgreSQL, com separação em camadas (Domain / Application / Infra / Interface HTTP).
  - **IA**: Google Gemini (JSON Mode), através de um `AiService` isolado, com parser e fallback determinístico.
  - **Qualidade**: Zod no frontend e backend, Jest + RTL, MSW para mocks, Docker para subir banco + backend.

---

### 2. Arquitetura do backend (NestJS + Prisma)

#### 2.1 Bootstrap e configuração global

Arquivo `backend/src/main.ts`:

- Cria a aplicação Nest com `AppModule`.
- Habilita **CORS** para permitir acesso do Next (porta 3000) para a API (porta 3001).
- Registra `ZodExceptionFilter` como filtro global para transformar erros Zod em respostas HTTP 400 padronizadas.
- Lê porta de `process.env.PORT` (default 3001) e inicia o servidor.

Ideia para explicar: o `main.ts` cuida apenas de infraestrutura de HTTP e preocupação cross-cutting (CORS, filtro de validação), sem tocar em regras de negócio.

#### 2.2 Módulo raiz e organização em camadas

Arquivo `backend/src/app.module.ts`:

- Importa apenas dois módulos:
  - `PrismaModule` (infraestrutura de banco),
  - `SolicitacaoModule` (casos de uso de solicitação).
- Não contém lógica de negócio – apenas compõe módulos, seguindo o espírito de **Clean Architecture**.

Organização de pastas:

- `domain/`:
  - `entities/solicitacao.entity.ts`: entidade de domínio independente de ORM.
  - `ai/analise-ia.types.ts`, `analise-ia.parser.ts`: tipos e lógica pura de parsing do retorno da IA.
- `application/`:
  - `dto/create-solicitacao.dto.ts`: DTO + validação Zod para criação.
  - `solicitacao.service.ts`: use case `criar` e `listar` solicitações.
- `infra/`:
  - `prisma/prisma.module.ts`: expõe `PrismaClient` como provider.
  - `repositories/solicitacao.repository.ts`: camada de repositório que abstrai Prisma.
  - `ai/ai.service.ts`: integração com Google Gemini.
  - `filters/zod.exception-filter.ts`: tradução de `ZodError` para HTTP 400.
- `solicitacao/`:
  - `solicitacao.module.ts`: wiring do módulo.
  - `solicitacao.controller.ts`: camada HTTP (REST).

Esse desenho separa:

- **Domínio**: tipos e regras independentes de framework.
- **Aplicação**: orquestração de casos de uso.
- **Infraestrutura**: detalhes de implementação (Prisma, Gemini, HTTP).

#### 2.3 Modelagem de dados (Prisma)

Arquivo `backend/prisma/schema.prisma`:

- Model `Solicitacao` tem os campos:
  - `titulo`, `descricao`, `localizacao`: dados originais do cidadão.
  - `categoria`, `prioridade`, `resumo_tecnico`: enriquecimento da IA.
  - `status`: `"aberta"` por padrão; preparado para evoluir (em andamento, concluída, etc.).
  - `createdAt`: timestamp automático com `now()`.
- Usa `cuid()` para IDs, o que é adequado para ambiente distribuído.
- `@@map("solicitacoes")` deixa o nome da tabela explícito no banco.

Mensagem chave: o schema Prisma é a **fonte da verdade do modelo de dados**, e o resto da aplicação tipa-se a partir dele via Prisma Client e tipos de domínio.

#### 2.4 Interface HTTP (Controller + DTO + filtro Zod)

Arquivo `backend/src/application/dto/create-solicitacao.dto.ts`:

- Usa Zod para descrever o contrato de entrada:
  - `titulo`: string (3–200 chars),
  - `descricao`: string (10–2000 chars),
  - `localizacao`: string (3–500 chars).
- Exporta tanto o `schema` quanto o `type` inferido (integração boa com TS).

Arquivo `backend/src/solicitacao/solicitacao.controller.ts`:

- `@Controller('solicitacoes')` expõe:
  - `POST /solicitacoes` para criação,
  - `GET /solicitacoes` para listagem.
- No `POST`:
  - Recebe `body: unknown` (não confia na forma).
  - Valida com `createSolicitacaoSchema.parse(body)` (Zod).
  - Em caso de erro, o `ZodExceptionFilter` converte para `400 Bad Request`.
  - Em caso de sucesso, delega para `SolicitacaoService.criar(dto)`.

Decisão importante: o controller **não conhece** detalhes de IA nem de banco; ele só valida a entrada e chama o use case.

#### 2.5 Camada de aplicação (use case)

Arquivo `backend/src/application/solicitacao.service.ts`:

- `SolicitacaoService` é um **use case** que recebe:
  - `SolicitacaoRepository` (persistência),
  - `AiService` (IA).
- Método `criar(dto)`:
  - chama `aiService.analisarRelato(titulo, descricao)`,
  - recebe `{ categoria, prioridade, resumo_tecnico }`,
  - monta o objeto de criação e chama `solicitacaoRepository.create(...)`,
  - devolve a entidade de domínio resultante.
- Método `listar()`:
  - delega para `solicitacaoRepository.findAll()`.

Esse design reforça o **SRP**:

- O use case orquestra a regra de negócio,
- O repositório persiste,
- O `AiService` integra com o provedor de IA.

#### 2.6 Repositório e entidade de domínio

Arquivo `backend/src/domain/entities/solicitacao.entity.ts`:

- Define `SolicitacaoEntity` e `SolicitacaoCreateInput` com tipos de negócio:
  - `Prioridade` é um union type `'Baixa' | 'Média' | 'Alta'`.
  - Entidade livre de qualquer detalhe de ORM ou HTTP.

Arquivo `backend/src/infra/repositories/solicitacao.repository.ts`:

- Recebe `PrismaClient` via DI.
- Métodos:
  - `create(input)`: chama `prisma.solicitacao.create` e converte o retorno para `SolicitacaoEntity`.
  - `findAll()`: busca todas as linhas ordenadas por `createdAt desc` e converte cada uma para entidade.
- Objetivo: permitir que o domínio fale com uma interface estável, mesmo que o ORM mude no futuro.

---

### 3. Integração com IA (Gemini) e Structured Output

#### 3.1 Objetivo da camada de IA

- Fornecer um **serviço de triagem** que:
  - Recebe `(titulo, descricao)`,
  - Devolve `{ categoria, prioridade, resumo_tecnico }`,
  - Não deixe vazamento de detalhes de Gemini para o resto do sistema.
- Toda a lógica de prompt, parsing e fallback está encapsulada em:
  - `backend/src/infra/ai/ai.service.ts` (integração),
  - `backend/src/domain/ai/analise-ia.parser.ts` (lógica pura de parsing).

#### 3.2 Prompt de sistema e JSON Mode

- `SYSTEM_PROMPT` define:
  - Papel: “especialista em Gestão Pública e Zeladoria Urbana”.
  - Regras de categorização (Iluminação, Via Pública, Saneamento, Limpeza Urbana, Outros).
  - Regras de priorização (Alta, Média, Baixa) com exemplos práticos de risco.
  - Regras para o resumo técnico (tom formal, impessoal, foco em O quê/Onde/Impacto).
  - Formato de saída exigido: **um objeto JSON válido**, sem texto fora do JSON.
- Na chamada ao Gemini:
  - `responseMimeType: 'application/json'` força o modelo a responder em **JSON Mode**.
  - `temperature: 0.1` reduz criatividade e alucinações, favorecendo previsibilidade.

Mensagem para a entrevista: “Eu tratei o prompt como uma especificação de produto para o modelo, usando JSON Mode para garantir Structured Output e reforçando o contrato também do lado do código.”

#### 3.3 AiService (integração com Gemini)

Funções principais do `AiService`:

- Construtor:
  - Lê `GEMINI_API_KEY`; se não existir, o serviço opera direto em modo fallback (não quebra a API).
  - Instancia `GoogleGenerativeAI` apenas se houver chave.
- `analisarRelato(titulo, descricao)`:
  - Concatena um prompt do usuário com título e descrição.
  - Se não houver `genAI`, devolve imediatamente `getFallback(...)`.
  - Cria o modelo com `systemInstruction` + `generationConfig` (JSON Mode).
  - Chama `generateContent(userPrompt)`.
  - Extrai `response.text()`, limpa e envia para `parseAndValidate`.
  - Se o parser retornar `null` ou se qualquer exceção ocorrer, usa `getFallback(userPrompt)`.
- `getFallback(text)`:
  - Retorna:
    - `categoria: 'Outros'`,
    - `prioridade: 'Média'`,
    - `resumo_tecnico`: texto padrão construído por `getFallbackResumo(text)`.

Ponto forte: o consumidor (`SolicitacaoService`) sempre recebe um objeto consistente, mesmo que a IA esteja fora do ar ou retorne algo inválido.

#### 3.4 Parser de Structured Output

Arquivo `backend/src/domain/ai/analise-ia.parser.ts`:

- `parseAndValidate(raw: string)`:
  - Remove cercas ```json ... ``` caso o modelo envolva o JSON em markdown.
  - Faz `JSON.parse` da string limpa.
  - Garante tipos:
    - `categoria`: se não for string, cai para `"Outros"`.
    - `prioridade`: passa por `normalizePrioridade` para mapear qualquer texto para o enum `'Baixa' | 'Média' | 'Alta'`.
    - `resumo_tecnico`: se faltar, usa o próprio `raw` como fallback.
  - Em caso de erro de parse, retorna `null` (para o `AiService` decidir fallback).
- `normalizePrioridade`:
  - Aceita exatamente `'Baixa'`, `'Média'`, `'Alta'`.
  - Se vier algo como `"prioridade alta"` ou `"gravidade baixa"`, identifica por substring e normaliza.
  - Caso contrário, retorna `'Média'`.
- `getFallbackResumo(text)`:
  - Constrói um resumo determinístico com prefixo `"Solicitação registrada:"`, corta em 200 caracteres e adiciona aviso de indisponibilidade da análise automática.

Na entrevista, enfatize que essa lógica é **pura e testável**, desacoplada do provedor de IA.

---

### 4. Fluxo end-to-end da solicitação

1. Cidadão acessa o frontend Next.js e preenche o formulário (`titulo`, `descricao`, `localizacao`).
2. Frontend valida os dados com Zod (no cliente) antes de enviar.
3. Frontend faz `POST` para `backend /solicitacoes` com JSON.
4. NestJS recebe o body como `unknown` e valida com Zod (backend).
5. Use case `SolicitacaoService.criar` chama o `AiService` para analisar o relato.
6. Resultado da IA (ou fallback) é combinado com os dados originais e salvo em PostgreSQL via Prisma.
7. API devolve a entidade criada (incluindo `categoria`, `prioridade`, `resumo_tecnico`, `status`, `createdAt`).
8. Frontend:
   - Mostra toast de sucesso.
   - Exibe card “Resultado da Análise de IA” com os dados retornados.
   - Dispara um refresh para o dashboard de chamados, que lista todas as solicitações.

Resumo para falar: “O fluxo inteiro foi desenhado para que validação, IA e persistência sejam orquestradas pelo use case, mantendo o controller fino e o frontend simples.”

---

### 5. Arquitetura do frontend (Next.js App Router)

#### 5.1 Estrutura geral

- Usa **App Router** (`src/app`) com:
  - `layout.tsx`: configura fonte global (Inter) e `Toaster` do Sonner para toasts globais.
  - `globals.css`: tokens de design (cores, radius) integrados ao Tailwind.
  - `page.tsx`: página principal com:
    - Hero (título, descrição, badge com ícone `Building2`),
    - Seção de formulário (`FormularioSolicitacao`),
    - Seção de dashboard (`DashboardSolicitacoes`).
- Estado compartilhado:
  - `page.tsx` mantém um `refreshTrigger` no estado local.
  - Quando o formulário cria uma solicitação com sucesso, incrementa `refreshTrigger`.
  - O dashboard depende de `refreshTrigger` no `useEffect` para recarregar a lista ao criar um novo chamado.

#### 5.2 Formulário resiliente (UX e validação)

Arquivo `frontend/src/lib/schema.ts`:

- Schema Zod do formulário:
  - Mesmo shape do DTO do backend (titulo, descricao, localizacao).
  - Regras de tamanho mín/máx iguais às do backend para manter o contrato alinhado.

Arquivo `frontend/src/components/formulario-solicitacao.tsx`:

- Usa `react-hook-form` com `zodResolver(formularioSolicitacaoSchema)`.
- Estados de UX:
  - `loading`: controla o texto do botão (normal x “Processando com IA...”) e desabilita durante a requisição.
  - `resultado`: guarda a última solicitação retornada para exibir o card de resultado da IA.
- Simulação de coordenadas:
  - Função `simularCoordenadas(localizacao: string)` gera lat/lng pseudoaleatórios.
  - Concatena `(sim: lat, lng)` ao texto de localização para demonstrar como seria um enriquecimento geográfico.
- Interação com API:
  - Usa `criarSolicitacao` de `frontend/src/lib/api.ts`, que faz `fetch` para `NEXT_PUBLIC_API_URL/solicitacoes`.
  - Em sucesso:
    - Limpa o formulário,
    - Exibe `toast.success`,
    - Atualiza `resultado` e chama `onSucesso` (para atualizar o dashboard).
  - Em erro:
    - Exibe `toast.error` com mensagem amigável.
- Card “Resultado da Análise de IA”:
  - Mostra:
    - Categoria (badge),
    - Prioridade com cor condicional (vermelho para Alta, âmbar para Média, neutro para Baixa),
    - `resumo_tecnico` dentro de um bloco destacado.

Esse componente demonstra **UX de elite**: feedback imediato, estados claros e visual limpo.

#### 5.3 Dashboard de solicitações

Arquivo `frontend/src/components/dashboard-solicitacoes.tsx`:

- Estado:
  - `items`: lista de `Solicitacao`,
  - `loading`, `error`.
- `useEffect`:
  - Dispara `listarSolicitacoes()` sempre que `refreshTrigger` muda.
  - Controla `loading` e trata erros, exibindo mensagem amigável com opção de “Tentar novamente”.
- Listagem:
  - Quando não há itens e não está carregando, mostra “Nenhuma solicitação ainda”.
  - Caso contrário, exibe uma lista de cards com:
    - Título (truncate),
    - Localização com ícone `MapPin`,
    - Resumo técnico (`line-clamp`),
    - Prioridade com cor semântica,
    - Categoria em badge,
    - Data formatada `pt-BR` + status.

Resumo: esse dashboard serve como uma mini visão do gestor, mostrando rapidamente o “pipeline” de chamados com prioridade e categoria em destaque.

---

### 6. Camada de acesso à API no frontend

Arquivo `frontend/src/lib/api.ts`:

- Define `API_URL` baseada em `NEXT_PUBLIC_API_URL` (ou fallback `http://localhost:3001` para dev).
- Funções:
  - `criarSolicitacao(payload)`:
    - `POST` para `/solicitacoes` com JSON.
    - Se a resposta não for OK, tenta extrair `message` do JSON de erro; caso contrário gera uma mensagem genérica com o status HTTP.
    - Retorna o JSON da resposta tipado como `Solicitacao`.
  - `listarSolicitacoes()`:
    - `GET` para `/solicitacoes` sem cache (`cache: 'no-store'`).

Camada fina, mas importante para:

- Centralizar a URL base da API,
- Padronizar tratamento de erro para o frontend.

---

### 7. Testes automatizados

#### 7.1 Backend (Jest + Supertest)

- **Teste unitário da lógica da IA** (`backend/src/domain/ai/analise-ia.parser.spec.ts`):
  - Garante que:
    - JSON válido vira `{ categoria, prioridade, resumo_tecnico }` correto.
    - Blocos ```json ... ``` são limpos.
    - Quando a categoria não é string, volta `"Outros"`.
    - Quando a prioridade é inválida, cai em `"Média"`.
    - `getFallbackResumo` inclui texto original e marca que a análise automática está indisponível.
- **Teste unitário do AiService** (`backend/src/infra/ai/ai.service.spec.ts`):
  - Usa `jest.mock('@google/generative-ai')` para simular o cliente Gemini.
  - Verifica:
    - Que o prompt enviado contém título e descrição.
    - Que JSON malformado não quebra a aplicação e retorna fallback.
    - Que respostas válidas de JSON são retornadas como `AnaliseIASchema` correto.
    - Que falhas na chamada (`generateContent` lançando erro) produzem fallback.
- **Teste de integração do endpoint** (`backend/src/solicitacao/solicitacao.controller.spec.ts`):
  - Sobe um `INestApplication` real com `AppModule`.
  - Faz override de:
    - `AiService` (mock retorna uma análise fake determinística),
    - `SolicitacaoRepository` (mock em memória).
  - Casos de teste:
    - `POST /solicitacoes` com dados válidos → `201`, corpo com `id`, `categoria`, `prioridade`, `resumo_tecnico`, etc.
    - `POST /solicitacoes` com dados inválidos → `400` (prova que Zod + filtro global funcionam).
    - `GET /solicitacoes` retorna lista (prova que integração entre controller, service e repo está ok).

#### 7.2 Frontend (Jest + React Testing Library)

- **Validação do formulário** (`frontend/src/components/__tests__/formulario-solicitacao.test.tsx`):
  - Renderiza o componente.
  - Submete sem preencher → espera ver mensagens de erro do Zod para título, descrição e localização.
  - Verifica estado de loading:
    - Usa uma Promise adiada para `criarSolicitacao` e testa se o botão mostra “Processando com IA...” enquanto a requisição está pendente.
    - Após resolver a Promise, espera que o card “Resultado da Análise de IA” apareça.
- **Integração formulário + API mockada** (`frontend/src/components/__tests__/formulario-api-msw.test.tsx`):
  - Mocka `criarSolicitacao` para devolver uma solicitação fake.
  - Preenche campos, envia:
    - Verifica se o card “Resultado da Análise de IA” é renderizado,
    - Verifica exibição da categoria e prioridade corretas,
    - Verifica texto do `resumo_tecnico`.
  - Segundo teste: simula falha na API e garante que `toast.error` é chamado.
- **Teste de schema** (`frontend/src/lib/schema.test.ts`):
  - Garante que dados válidos passam, e que violações simples (título curto, descrição curta) são rejeitadas.

Esses testes mostram preocupação com:

- Contrato de dados (Zod em ambos os lados),
- Resiliência da integração com IA,
- Experiência de usuário no formulário.

---

### 8. Docker e execução

- Arquivo `docker-compose.yml`:
  - Serviço `postgres`:
    - Imagem `postgres:16-alpine`,
    - Usuário/senha/database próprios para o case,
    - Healthcheck (`pg_isready`) antes de subir o backend.
  - Serviço `backend`:
    - Builda Dockerfile do Nest,
    - Injeta `DATABASE_URL`, `PORT`, `GEMINI_API_KEY`, `GROQ_API_KEY`,
    - Expõe porta 3001.
- Arquivo `backend/Dockerfile`:
  - Stage builder:
    - Instala dependências com `npm ci`,
    - Roda `prisma generate` e `npm run build`.
  - Stage final:
    - Copia `dist`, `node_modules`, `package.json`, `prisma`,
    - Define `NODE_ENV=production`,
    - `CMD ["node", "dist/main.js"]`.

Passos típicos para rodar localmente:

1. `docker-compose up -d postgres`
2. `cd backend && npm install && npx prisma migrate dev && npm run start:dev`
3. `cd frontend && npm install && npm run dev`

---

### 9. Pontos fortes para enfatizar na entrevista

- **Clean Architecture / SOLID**:
  - Domínio independente de Nest, Prisma e Gemini.
  - Use cases claros (`SolicitacaoService`) e controllers finos.
  - `AiService` com responsabilidade única de integração com LLM.
- **Robustez da IA**:
  - JSON Mode + prompt prescritivo para Structured Output.
  - Parser próprio + fallback evitam quebrar o fluxo quando a IA erra.
- **UX de elite**:
  - Formulário com estados claros (loading, sucesso, erro),
  - Card visualizando a decisão da IA,
  - Dashboard simples mas útil para o gestor.
- **Qualidade e testes**:
  - Zod compartilhado entre frontend e backend.
  - Testes unitários para lógica crítica da IA.
  - Testes de integração para o endpoint de criação.
  - Testes de UI com Jest + RTL garantindo comportamento do formulário.

Use este arquivo como roteiro: comece pela visão de negócio, depois caminhe pelas camadas (backend, IA, frontend, testes, Docker) e feche reforçando como as decisões suportam escalabilidade, manutenibilidade e segurança do fluxo de dados.

