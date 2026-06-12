# Workflow de Desenvolvimento — Projeto Vanguarda

> Processo que transforma stories do `BACKLOG.md` em codigo funcional, testado e deployado.
> Complementa o `WORKFLOW-PLANNING.md` (que cobre da ideia ao backlog).

---

## Visao Geral

O workflow tem **6 fases**, executadas por agentes especializados com separacao clara de responsabilidades.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#1e293b', 'primaryTextColor': '#f8fafc', 'primaryBorderColor': '#475569', 'lineColor': '#94a3b8', 'clusterBkg': '#0f172a', 'clusterBorder': '#334155'}}}%%

flowchart TD
    START([BACKLOG.md aprovado]) --> PICK[Selecionar story da sprint]
    PICK --> CHECK{Precisa de\ninfraestrutura?}

    CHECK -->|Sim| INFRA
    CHECK -->|Nao| DS

    subgraph INFRA [" 1. Infraestrutura — devops "]
        MIG[Migration + RLS + types]
    end

    subgraph DS [" 2. Design System — designops "]
        TOKEN[Tokens / primitivos shadcn]
    end

    subgraph UI [" 3. UI e Logica — frontend "]
        COMP[Componentes, paginas, hooks]
    end

    subgraph SB [" 4. Documentacao — storybook-expert "]
        STORY[Stories CSF3 + docs + interaction tests]
    end

    subgraph QA [" 5. Qualidade — qa "]
        TEST[Testes + a11y + performance + seguranca]
    end

    subgraph REVIEW [" 6. Review e Deploy — devops "]
        REV[/review/] --> COMMIT[Commit] --> DEPLOY[Deploy Vercel]
    end

    INFRA --> DS --> UI --> SB --> QA --> REVIEW
    REVIEW --> DONE([Story concluida — status no BACKLOG.md])
    DONE --> PICK

    style INFRA fill:#1e3a5f,stroke:#3b82f6,stroke-width:2px,color:#e0f2fe
    style DS fill:#3b1f5e,stroke:#8b5cf6,stroke-width:2px,color:#ede9fe
    style UI fill:#1a3c34,stroke:#10b981,stroke-width:2px,color:#d1fae5
    style SB fill:#2d3748,stroke:#a78bfa,stroke-width:2px,color:#e9d5ff
    style QA fill:#5c3a1e,stroke:#f59e0b,stroke-width:2px,color:#fef3c7
    style REVIEW fill:#1c1917,stroke:#94a3b8,stroke-width:2px,color:#f8fafc
    style DONE fill:#064e3b,stroke:#10b981,color:#d1fae5
```

## Agentes de desenvolvimento

| Agente | Slug | Escopo | Nunca faz |
|--------|------|--------|-----------|
| **DevOps** | `devops` | Migrations, RLS, deploy, code review, seguranca, arquitetura | DROP/TRUNCATE sem dupla confirmacao |
| **DesignOps** | `designops` | Tokens CSS, camada expressiva, primitivos shadcn, compliance DS | Criar componentes de negocio |
| **Frontend** | `frontend` | Componentes de negocio, paginas, layouts, hooks | Editar `ui/` ou tokens |
| **Storybook Expert** | `storybook-expert` | Stories CSF3, docs MDX, interaction tests, a11y no Storybook | Editar `ui/` ou logica de negocio |
| **QA** | `qa` | Testes, acessibilidade, performance, seguranca (development QA) | Aprovar sem evidencias |

## Handoff por story

Toda story do `BACKLOG.md` (ex: `S-001`) e a unidade de trabalho e rastreabilidade:

1. **Branch:** o ID da story entra no nome — `feat/S-001-editar-perfil`
2. **Commits:** prefixo convencional com o ID — `feat(S-001): adiciona formulario de perfil`
3. **Conclusao:** ao finalizar, atualizar o status da story no `BACKLOG.md` (e `TASKS.md` se for marco relevante)

---

## Fase 1 — Infraestrutura (agente `devops`)

### Precisa de infraestrutura?

Execute esta fase **apenas se** a story envolve:

- Nova tabela ou mudanca de schema
- Nova API externa (integracao)
- Mudanca de auth ou RLS
- Novo bucket de storage

Caso contrario, **pule direto para a Fase 2** (ou 3, se nao ha necessidade de DS).

### Fluxo

`apply_migration` (DDL) → configurar RLS policies → `get_advisors` (security + performance) → `generate_typescript_types` → atualizar `database.types.ts` e queries em `src/lib/supabase/queries/`.

**Comando:** `/db-migration <descricao>`

### Regras

- DDL sempre via `apply_migration` (nunca `execute_sql`)
- Toda tabela nova com RLS habilitado e policies
- Checar advisors apos cada mudanca de schema
- Nunca expor credenciais ou secrets

---

## Fase 2 — Design System (agente `designops`)

Execute quando a story precisa de novos primitivos UI, tokens ou utilities expressivas.

### Fluxo

`npx shadcn@latest add <componente>` → instala em `src/components/ui/` → atualiza catalogo (`ds-components`) → atualiza `globals.css` e `ds-foundations` se houver tokens novos.

**Comandos:** `/ds-manage add <comp>` | `/ds-manage audit` | `/ds-manage update-tokens`

### Regras

- Primitivos **apenas** via CLI shadcn (nunca manualmente)
- Tokens vivem exclusivamente em `src/app/globals.css`
- Frontend **nunca** edita `src/components/ui/` — solicita via `/ds-manage`
- Documentar alteracoes nas skills `ds-foundations` e `ds-components`

---

## Fase 3 — UI e Logica (agente `frontend`)

Sempre executada — toda story com interface passa por aqui.

### Fluxo

Consultar `ds-foundations`/`ds-components` → criar componente de negocio (`src/components/<dominio>/`) → criar pagina (`src/app/<rota>/page.tsx`) → criar hooks (`src/hooks/use-<nome>.ts`) se necessario.

**Comandos:** `/new-component <Nome>` | `/new-page <rota>`

### Regras

- **Server Components** por padrao (`"use client"` apenas com interatividade real)
- Named exports, TypeScript strict, apenas Tailwind; toda page exporta `metadata`
- `getUser()` (nunca `getSession()`) para autenticacao; validacao com Zod em Server Actions
- Arquivos kebab-case com export PascalCase named
- Usar apenas primitivos e tokens existentes no DS — faltou algo, acionar o `designops`

---

## Fase 4 — Documentacao (agente `storybook-expert`)

Apos criar ou modificar componentes — toda UI publica deve ter stories.

### Fluxo

Story CSF3 co-locada (`<componente>.stories.tsx`) → interaction tests (play functions) → docs MDX se componente complexo → validar a11y via addon-a11y.

**Comandos:** `/sb-story <Nome>` | `/sb-test <Nome>` | `/sb-docs <Nome>` | `/sb-a11y <Nome>` | `/sb-audit`

### Regras

- Sempre CSF3 com `satisfies Meta<typeof Component>` e `tags: ['autodocs']`
- Titles por dominio: `Primitives/Button`, `Dashboard/StatsCard`
- Nunca modificar `src/components/ui/`

---

## Fase 5 — Qualidade (agente `qa`)

Antes de commitar — toda mudanca significativa passa por QA. O agente `qa` cuida **apenas de development QA** (a validacao de artefatos de planejamento e do agente `qa-gate`, ver `WORKFLOW-PLANNING.md`).

### Fluxo

Testes unit (Vitest) → integration (RTL) → E2E (Playwright) → a11y (axe-core, WCAG 2.1 AA) → performance (Core Web Vitals) → seguranca (npm audit, RLS, headers) → relatorio com evidencias e severidades.

**Comandos:** `/qa-test all` | `/qa-test coverage` | `/qa-a11y <pagina>` | `/qa-perf <pagina>` | `/qa-security` | `/qa-audit` (scorecard completo)

> **Escopo de a11y:** `/sb-a11y` audita componentes isolados no Storybook (addon-a11y); `/qa-a11y` audita paginas do app rodando.

### Piramide de testes (Testing Trophy)

Prioridade: Integration > Unit > E2E > Static.

| Tipo | Ferramenta | Alvo |
|------|-----------|------|
| Unit / Integration | Vitest + RTL | 80% global / 90% critico |
| E2E | Playwright | Fluxos criticos |
| A11y | axe-core | WCAG 2.1 AA |
| Performance | Lighthouse CI | LCP < 2.5s, CLS < 0.1, INP < 200ms |

Toda issue recebe severidade (critico/alto/medio/baixo) com correcao concreta sugerida.

---

## Fase 6 — Review e Deploy (agente `devops`)

Fase de responsabilidade do **`devops`**: code review via `/review` e deploy via Vercel MCP.

### Fluxo

1. `/review` — verifica TypeScript, React patterns, Tailwind, Supabase, seguranca e convencoes
2. Commit na branch da story (`feat(S-NNN): ...`)
3. Push → preview deploy na Vercel → validar preview
4. Merge para `main` → production deploy
5. Atualizar status da story no `BACKLOG.md` (e `TASKS.md` se relevante)

---

## Fronteiras criticas

| Fronteira | Regra |
|-----------|-------|
| Frontend → DesignOps | Frontend **nunca** edita `src/components/ui/` nem tokens. Usa `/ds-manage`. |
| DevOps → Producao | **Nunca** DROP/TRUNCATE sem dupla confirmacao explicita do usuario. |
| QA → Aprovacao | **Nunca** aprova sem evidencias (output de comandos, numeros, codigo). |
| Storybook → Logica | **Nunca** modifica logica de negocio. Apenas documenta e testa UI isolada. |

---

## Referencia rapida de comandos

| Comando | O que faz | Agente |
|---------|-----------|--------|
| `/db-migration <desc>` | Cria migration Supabase | devops |
| `/auth-guard` | Adiciona protecao de autenticacao | devops |
| `/ds-manage add <comp>` / `audit` / `update-tokens` | Gerencia o DS | designops |
| `/new-component <Nome>` | Cria componente de negocio | frontend |
| `/new-page <rota>` | Cria pagina Next.js | frontend |
| `/sb-story` / `/sb-test` / `/sb-docs` / `/sb-a11y` / `/sb-audit` / `/sb-setup` | Storybook | storybook-expert |
| `/qa-test` / `/qa-a11y` / `/qa-perf` / `/qa-security` / `/qa-audit` | Qualidade | qa |
| `/review` | Code review antes de commit | devops |
| `/status` | Estado atual do projeto | — |
| `/progress` / `/sprint` / `/refine` | Gestao do backlog | sm |

---

## Exemplo: desenvolvendo uma story completa

Story `S-001`: *"Como usuario, quero editar meu perfil para atualizar minhas informacoes"*

```
1. Ler S-001 no BACKLOG.md → criterios de aceitacao
2. Criar branch feat/S-001-editar-perfil
3. /db-migration add-profile-fields      → devops (precisa de schema novo)
4. /ds-manage add dialog                 → designops (Dialog nao existe)
5. /new-component ProfileForm            → frontend
6. /new-page dashboard/profile           → frontend
7. /sb-story ProfileForm + /sb-test      → storybook-expert
8. /qa-test all + /qa-a11y dashboard/profile → qa
9. /review                               → devops
10. Commit feat(S-001): ... → preview → merge → deploy
11. Atualizar status de S-001 no BACKLOG.md
```

---

## Relacao com o planejamento

- **Entrada:** `docs/BACKLOG.md` aprovado pelo agente `qa-gate`
- **Saida:** feature funcional, testada e deployada, com status atualizado no backlog
- **Feedback:** mudanca de escopo durante o dev retorna ao planejamento (`pm` ou `sm`)

---

> Ultima atualizacao: 2026-06-12
