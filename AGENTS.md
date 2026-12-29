# Base para sites · Vanguarda

Este é um ponto de partida público para sites com Next.js, React, TypeScript e Supabase. A base traz cadastro, login, painel e uma biblioteca de interface. O nome Vanguarda ainda aparece no pacote e nos documentos.

## Onde está cada coisa

| Preciso de | Abro |
| --- | --- |
| Começar um site a partir da base | Clone para uma pasta nova, fora desta, e troque o `origin` pelo repositório do projeto. Siga o Setup do `README.md` e depois `/briefing`. Sem login no site, retire `src/app/auth/`, `src/app/login/`, `src/app/signup/`, `src/app/dashboard/` e `src/middleware.ts` |
| Instalar e rodar a base | `README.md` e os scripts de `package.json` |
| Ver as etapas concluídas | `TASKS.md` |
| Planejar um projeto ou desenvolver uma história | `docs/WORKFLOW-PLANNING.md` e `docs/WORKFLOW-DEVELOPMENT.md` |
| Entender a arquitetura | `docs/ARCHITECTURE.md` |
| Ver quem protege uma rota | `src/middleware.ts` e `src/lib/supabase/` |
| Conferir o sistema de design | `docs/DESIGN-SYSTEM.md`, `components.json`, `src/app/globals.css` e `src/components/ui/` |
| Regras completas dos agentes, critérios de pronto e uso do backlog | `docs/SECOES-PADRAO.md`. Vai inteiro para os projetos novos |
| Usar uma skill ou seguir um papel | `.agents/skills/` e `.claude/agents/`. Sem subagentes, leia o arquivo do papel e siga |

## Vale sempre

- Mantenha o modelo público e genérico. Use dados fictícios nos exemplos. Identidade visual, textos exclusivos e dados de um projeto ficam na cópia que o utiliza.
- Registre as decisões antes de implementar. Siga os requisitos aprovados e atualize `TASKS.md` a cada etapa. Combine o idioma dos commits com quem mantém o projeto.
- Use App Router, TypeScript e Tailwind CSS 4. Prefira componentes de servidor. Use os recursos de imagens e fontes do Next.js para reduzir o JavaScript no navegador.
- Valide entradas e Server Actions com Zod. Para confirmar identidade, use `getUser()`. Selecione só as colunas necessárias. Credenciais e identificadores do ambiente ficam fora da base.

## Armadilhas

- O planejamento gera o briefing, o PRD e o backlog em `docs/`. Eles ainda não acompanham o modelo. Siga `/briefing`, `/prd`, `/backlog` e `/qa-gate`. Quando existir, o backlog orienta a próxima história e recebe o andamento das tarefas.
- O middleware protege o prefixo `/dashboard`. Confira a proteção de cada rota nova. Antes de operar no Supabase, confirme o projeto do ambiente com a pessoa responsável.
- Tokens e `src/components/ui/` só mudam por `/ds-manage`. Para criar componente, siga `ds-components` e `docs/SECOES-PADRAO.md`, com os nomes de arquivo e as pastas por domínio.

## Como conferir

1. Rode `npm run dev`. Confira a entrada, a saída e o acesso ao painel com e sem sessão. Para a interface isolada, rode `npm run storybook`.
2. Por história, verifique os critérios de aceite e atualize as tarefas. Rode `npm run lint`, `npx tsc --noEmit` e `npm run build`.
3. Por sprint e antes de publicar, siga os critérios de Sprint e de Release e os requisitos não funcionais em `docs/SECOES-PADRAO.md`. Para publicar, siga `.agents/skills/deploy/SKILL.md`.
