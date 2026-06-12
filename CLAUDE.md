# CLAUDE.md — Contexto do projeto Vanguarda

Este arquivo serve como fonte de verdade para o Claude Code sobre o projeto.

## Sobre o projeto

Vanguarda e uma aplicacao web fullstack moderna em fase inicial (greenfield).

## Stack definida

- **Framework:** Next.js com App Router
- **Linguagem:** TypeScript
- **UI:** React
- **Estilizacao:** Tailwind CSS
- **Auth:** Supabase Auth
- **Banco de dados:** Supabase (PostgreSQL)
- **Storage:** Supabase Storage
- **Runtime:** Node.js v25.6.0 / npm 11.8.0

## Supabase

- **Project ID:** `pppoerbszfgahlcercyt`
- **Regiao:** `sa-east-1`

## Decisoes tecnicas tomadas

1. App Router (e nao Pages Router) — padrao moderno do Next.js
2. TypeScript — tipagem estatica para seguranca e DX
3. Tailwind CSS — estilizacao utilitaria
4. Supabase como BaaS unico (auth + db + storage) — simplifica infraestrutura
5. shadcn/ui como Design System base (new-york style, Radix UI, Tailwind CSS 4)
6. Separacao governanca/criacao do DS via agents DesignOps e Frontend
7. Componentes de negocio organizados em subpastas tematicas por dominio

## Convencoes

- Documentar decisoes aqui antes de implementar
- Manter `TASKS.md` atualizado a cada etapa concluida
- Variaveis de ambiente sensiveis nunca no repositorio (usar `.env.local`)
- Commits em portugues ou ingles (a definir com o usuario)

## Regras compartilhadas dos agentes

- Nunca inventar requisitos — basear-se estritamente no artefato-fonte (pitch → briefing → PRD → backlog)
- Nunca expor ou commitar secrets, conteudo de `.env` ou tokens
- Atualizar `TASKS.md` ao concluir etapas
- Validacao com Zod em Server Actions e inputs de usuario
- `getUser()` sempre — nunca `getSession()` para verificar autenticacao
- Arquivos kebab-case com export PascalCase named
- `cva` para variantes de componentes

## Definition of Done

### Story DoD

- Todos os acceptance criteria verificados
- Sem erros TypeScript (`tsc --noEmit`)
- Build passa (`next build`)
- `TASKS.md` atualizado

### Sprint DoD

- Todas as stories atendem o Story DoD
- Integracao entre stories verificada
- Sem regressoes
- Deploy preview funcional

### Release DoD

- Sprint DoD completo
- Core Web Vitals nos alvos (LCP < 2.5s, CLS < 0.1, INP < 200ms)
- Auditoria de acessibilidade (WCAG 2.1 AA)
- Review de seguranca

## Requisitos nao-funcionais padrao

- **Acessibilidade:** WCAG 2.1 AA
- **Navegadores:** ultimas 2 versoes dos navegadores modernos

## Performance Web

- Server Components como padrao (Client Components apenas com interatividade)
- `next/image` para imagens, `next/font` para fontes
- Minimizar bundle JS do client
- Queries Supabase com SELECT seletivo (nao `select('*')`)

### Core Web Vitals (alvos)

| Metrica | Alvo    |
|---------|---------|
| LCP     | < 2.5s  |
| CLS     | < 0.1   |
| INP     | < 200ms |

## Design System

### Arquitetura

O DS segue separacao de **governanca** (DesignOps) e **criacao** (Frontend):

```
GOVERNANCA (DesignOps)               CRIACAO (Frontend)
├── src/app/globals.css (tokens)     ├── src/components/<dominio>/*.tsx
├── src/components/ui/ (primitivos)  ├── src/app/**/page.tsx
├── ds-foundations (skill)           ├── src/app/**/layout.tsx
└── ds-components (skill)           └── Consome primitivos, nunca edita
```

### Stack do DS

- **Base:** shadcn/ui (new-york style) + Radix UI + Tailwind CSS 4
- **Tokens:** CSS variables em `globals.css` (hex + oklch para destructive)
- **Helper:** `cn()` em `src/lib/utils.ts` (clsx + tailwind-merge)
- **Fontes:** Outfit (display, uppercase) + Inter (body) + JetBrains Mono via next/font
- **Primary:** atmos (#77C5D5) — brand color principal
- **Icones:** lucide-react
- **Config:** `components.json` na raiz

### Estrutura de componentes

```
src/components/
├── ui/                    # Primitivos shadcn (GOVERNANCA — nao editar)
├── dashboard/             # Componentes do dominio dashboard
├── auth/                  # Componentes do dominio auth
├── shared/                # Componentes reutilizaveis entre dominios
└── ...                    # Novos dominios conforme necessidade
```

### Regras do DS

- Primitivos em `ui/` sao instalados via CLI (`npx shadcn@latest add`) — nunca editados manualmente
- Componentes de negocio ficam em subpastas tematicas por dominio
- Frontend nunca toca em `ui/` nem em tokens — usa `/ds-manage` para solicitar
- Tokens alterados apenas via DesignOps
- Skills `ds-foundations` e `ds-components` sao a documentacao viva do DS

### Comandos do DS

- `/ds-manage add <componente>` — instala primitivo shadcn via DesignOps
- `/ds-manage audit` — audita compliance do DS
- `/ds-manage update-tokens` — atualiza tokens
- `/new-component <Nome>` — cria componente de negocio via Frontend
- `/new-page <rota>` — cria pagina via Frontend

## Backlog — Fonte de verdade

O arquivo `docs/BACKLOG.md` e a **fonte de verdade** do projeto para desenvolvimento. Ele contem:

- **Epicos** (herdados do PRD) com status e prioridade
- **User Stories** no formato "Como [persona], quero [acao] para [beneficio]"
- **Tasks tecnicas** granulares por story, com estimativas em story points
- **Dependencias** entre stories
- **Sprints** organizadas com status de progresso

### Hierarquia de documentos

```
docs/BRIEFING.md   → Visao e requisitos brutos (input do PM)
docs/PRD.md        → Requisitos estruturados e epicos (input do SM)
docs/BACKLOG.md    → Stories e tasks prontas para execucao (FONTE DE VERDADE)
TASKS.md           → Tracking rapido de fases e marcos do projeto
```

### Regras de uso

1. **Inicio de sessao:** leia `docs/BACKLOG.md` para saber o que desenvolver a seguir
2. **Consulte `TASKS.md`** para contexto de fases e marcos ja concluidos
3. **Ao concluir uma story/task:** atualize o status no `BACKLOG.md` (e `TASKS.md` se relevante)
4. **Se o BACKLOG.md nao existir:** o workflow de planejamento ainda nao foi executado — use `/briefing` → `/prd` → `/backlog` → `/qa-gate`

## Agentes do projeto

| Agente | Model | Escopo |
|--------|-------|--------|
| `briefing` | opus | Planejamento — discovery guiado em 6 dimensoes, gera `docs/BRIEFING.md` |
| `pm` | opus | Planejamento — PRD com epicos, MoSCoW e criterios de aceitacao, gera `docs/PRD.md` |
| `sm` | opus | Planejamento — stories, tasks, estimativas e sprints, gera `docs/BACKLOG.md` |
| `qa-gate` | haiku | Gate read-only — valida artefatos de planejamento e emite veredito no chat |
| `qa` | sonnet | Execucao — development QA: testes, a11y, performance e seguranca |
| `frontend` | sonnet | Execucao — componentes de negocio, paginas e layouts consumindo o DS |
| `designops` | sonnet | Execucao — governanca do DS: tokens, primitivos shadcn e auditoria |
| `storybook-expert` | sonnet | Execucao — stories CSF3, docs MDX, interaction tests e a11y no Storybook |
| `devops` | opus | Infra — Supabase, Vercel, code review (`/review`), deploy, seguranca e arquitetura |

### Workflows documentados

- **Planejamento:** `docs/WORKFLOW-PLANNING.md` — da ideia ao backlog (`/briefing` → `/prd` → `/backlog` → `/qa-gate`)
- **Desenvolvimento:** `docs/WORKFLOW-DEVELOPMENT.md` — do backlog ao deploy (6 fases, handoff por story S-NNN em branch e commits)
