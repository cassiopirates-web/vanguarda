# Workflow de Planejamento — Projeto Vanguarda

> Processo que transforma uma ideia bruta em um backlog estruturado e pronto para execucao.
> Complementa o `WORKFLOW-DEVELOPMENT.md` (que cobre do backlog ao deploy).

---

## Visao Geral

O workflow e composto por **3 fases sequenciais + 1 quality gate**, executadas por agentes especializados. Cada fase produz um artefato que alimenta a proxima, garantindo rastreabilidade.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#1e293b', 'primaryTextColor': '#f8fafc', 'primaryBorderColor': '#475569', 'lineColor': '#94a3b8', 'clusterBkg': '#0f172a', 'clusterBorder': '#334155'}}}%%

flowchart TD
    START([Nova ideia de projeto]) --> P1

    subgraph P1 [" FASE 1 — Discovery "]
        BA[Agente briefing] --> BRIEF[docs/BRIEFING.md]
    end

    subgraph P2 [" FASE 2 — Definicao "]
        PM[Agente pm] --> PRD[docs/PRD.md]
    end

    subgraph P3 [" FASE 3 — Decomposicao "]
        SM[Agente sm] --> BACKLOG[docs/BACKLOG.md]
    end

    subgraph GATE [" FASE 4 — QA Gate "]
        QG[Agente qa-gate] --> V{Veredito}
    end

    P1 --> P2
    P2 --> P3
    P3 --> GATE

    V -->|APROVADO| DEV([Workflow de Desenvolvimento])
    V -->|REPROVADO| FB[Feedback loop]
    FB -.->|volta a fase com problema| P1
    FB -.-> P2
    FB -.-> P3

    style P1 fill:#1e3a5f,stroke:#3b82f6,stroke-width:2px,color:#e0f2fe
    style P2 fill:#3b1f5e,stroke:#8b5cf6,stroke-width:2px,color:#ede9fe
    style P3 fill:#1a3c34,stroke:#10b981,stroke-width:2px,color:#d1fae5
    style GATE fill:#5c3a1e,stroke:#f59e0b,stroke-width:2px,color:#fef3c7
    style DEV fill:#064e3b,stroke:#10b981,color:#d1fae5
```

## Agentes do planejamento

| Agente | Model | Responsabilidade | Input | Output |
|--------|-------|------------------|-------|--------|
| `briefing` | opus | Discovery guiado em 6 dimensoes | Ideia bruta do usuario | `docs/BRIEFING.md` |
| `pm` | opus | PRD com epicos, MoSCoW e criterios de aceitacao | `BRIEFING.md` | `docs/PRD.md` |
| `sm` | opus | Stories, tasks, estimativas e sprints | `PRD.md` | `docs/BACKLOG.md` |
| `qa-gate` | haiku | Validacao read-only dos artefatos | Todos os artefatos | Veredito no chat |

## Slash commands do planejamento

| Comando | Agente | Descricao |
|---------|--------|-----------|
| `/briefing` | briefing | Inicia ou revisa o briefing do projeto |
| `/prd` | pm | Gera ou revisa o PRD a partir do briefing |
| `/backlog` | sm | Decompoe o PRD em stories e tasks |
| `/qa-gate` | qa-gate | Valida os artefatos de planejamento |
| `/sm` | sm | Invoca o Scrum Master para tarefas gerais de backlog |
| `/refine` | sm | Refina stories — divide, detalha, re-estima |
| `/sprint` | sm | Planeja ou reorganiza sprints |
| `/progress` | sm | Rastreia progresso do backlog |

---

## Fase 1 — Discovery (agente `briefing`)

Transforma uma ideia vaga em briefing estruturado via entrevista guiada.

**Fluxo:** verifica se `docs/BRIEFING.md` existe (se sim, oferece revisar/resumir) → pede o pitch livre do usuario → identifica gaps nas 6 dimensoes → entrevista apenas as dimensoes com gaps (max 3 perguntas por mensagem) → recap com confirmacao → gera `docs/BRIEFING.md`.

**As 6 dimensoes:**

| Dimensao | O que explora |
|----------|---------------|
| Visao | Problema, proposta de valor, diferencial, nao-objetivos |
| Publico | Personas, dores, jornadas, usuarios secundarios |
| Funcionalidades | Core (MVP), desejaveis (V1), futuras (V2+) |
| Tecnico | Integracoes externas, performance, restricoes (LGPD etc.) |
| Negocio | Monetizacao, KPIs, timeline, orcamento |
| Design | Referencias visuais, tom da marca, acessibilidade |

**Artefato:** `docs/BRIEFING.md` — visao, personas, funcionalidades, requisitos tecnicos, metricas, restricoes e referencias de UX. Gaps ficam marcados como `[A DEFINIR]`.

---

## Fase 2 — Definicao (agente `pm`)

Traduz o briefing em **PRD (Product Requirements Document)** profissional.

**Responsabilidades:**

- Traduzir linguagem de negocio em requisitos rastreaveis
- Definir epicos (EP-NN) com >= 3 criterios de aceitacao mensuraveis cada
- Priorizar via MoSCoW (distribuicao equilibrada — nunca tudo Must)
- Delimitar MVP (max 5-7 epicos) vs releases futuras (V1, V2+)
- Identificar riscos, mitigacoes e dependencias (sem ciclos)
- Definir requisitos nao-funcionais especificos do projeto

**Artefato:** `docs/PRD.md` (10 secoes) — resumo executivo, objetivos e metricas, personas, escopo, epicos, requisitos nao-funcionais, arquitetura de alto nivel, riscos, cronograma de releases e glossario.

---

## Fase 3 — Decomposicao (agente `sm`)

Decompoe o PRD em **stories** e **tasks** granulares, prontas para desenvolvimento.

**Hierarquia:** Epico (definido pelo PM) → User Story (SM) → Task tecnica (SM).

| Nivel | Formato |
|-------|---------|
| Epico | Titulo + descricao + criterios de aceitacao (herdado do PRD) |
| Story | "Como [persona], quero [acao] para [beneficio]" + AC em Given/When/Then |
| Task | Tarefa tecnica executavel em 2-4h, sempre com arquivos-alvo |

**Metodologia:** estimativas t-shirt (P < 2h, M 2-4h, G 4-8h — acima disso, quebrar a story), validacao INVEST por story, dependencias mapeadas (Depende de / Bloqueia), sprints de 1 semana com Sprint Goal.

**Artefato:** `docs/BACKLOG.md` — Definition of Done (3 niveis), epicos com stories (S-NNN) e tasks (T-NNN), dependencias e sprints sugeridas. E a **fonte de verdade** do desenvolvimento.

---

## Fase 4 — QA Gate (agente `qa-gate`)

Validacao executada pelo agente **`qa-gate`** (model haiku, **read-only**: apenas Read, Glob e Grep). Ele le os artefatos, valida contra checklists, faz validacao cruzada e emite o veredito **no chat** — nunca cria ou edita arquivos.

> O agente `qa` nao participa do planejamento — ele cuida apenas de QA de desenvolvimento (testes, a11y, performance, seguranca).

### Criterios de aprovacao

| Artefato | Criterio | Obrigatorio |
|----------|----------|:-----------:|
| `BRIEFING.md` | 6 dimensoes preenchidas | Sim |
| `BRIEFING.md` | Sem ambiguidades ou contradicoes | Sim |
| `PRD.md` | Pelo menos 1 epico (EP-NN) com criterios de aceitacao | Sim |
| `PRD.md` | MVP claramente delimitado | Sim |
| `PRD.md` | Requisitos nao-funcionais presentes | Sim |
| `PRD.md` | Riscos e mitigacoes identificados | Sim |
| `BACKLOG.md` | Stories no formato "Como X, quero Y para Z" | Sim |
| `BACKLOG.md` | Cada story com pelo menos 1 task e criterios de aceitacao | Sim |
| `BACKLOG.md` | Estimativas, dependencias e sprints | Desejavel |

### Validacao cruzada

- Todas as features do BRIEFING estao refletidas no PRD?
- Todos os epicos do PRD tem stories no BACKLOG?
- Requisitos nao-funcionais do PRD tem tasks correspondentes?

### Feedback loop

Quando o `qa-gate` reprova, ele emite veredito REPROVADO indicando: qual artefato falhou, o que esta faltando (com evidencia da secao), qual agente corrige (`briefing`, `pm` ou `sm`) e qual skill rodar. Qualquer criterio obrigatorio em FALHA reprova; criterio desejavel ausente vira apenas observacao. O fluxo retorna a fase correspondente.

---

## Fluxo de Arquivos

```
docs/BRIEFING.md   → input do pm        (visao crua do projeto)
docs/PRD.md        → input do sm        (requisitos estruturados e epicos)
docs/BACKLOG.md    → FONTE DE VERDADE   (stories e tasks; status atualizado durante o dev)
TASKS.md           → tracking rapido de fases e marcos (mantido em sync)
CLAUDE.md          → referencia o BACKLOG.md como handoff principal
```

---

## Proximo passo

Com o BACKLOG.md aprovado pelo `qa-gate`, o desenvolvimento segue o **`WORKFLOW-DEVELOPMENT.md`** — do backlog ao deploy, com handoff por story (S-NNN referenciada em branch e commits).

---

> Ultima atualizacao: 2026-06-12
