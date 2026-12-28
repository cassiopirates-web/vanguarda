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
| Editar páginas e conferir o layout | `src/app/` e `src/app/layout.tsx` |
| Entender login, cadastro e painel | `src/app/auth/`, `src/app/login/`, `src/app/signup/` e `src/app/dashboard/` |
| Ver quem protege uma rota | `src/middleware.ts` e `src/lib/supabase/` |
| Conferir o sistema de design | `docs/DESIGN-SYSTEM.md`, `components.json`, `src/app/globals.css` e `src/components/ui/` |
| Regras completas dos agentes, critérios de pronto e uso do backlog | `docs/SECOES-PADRAO.md`. Vai inteiro para os projetos novos |
| Usar uma skill ou consultar um papel | `.agents/skills/` e `.claude/agents/` |

## Vale sempre

- Mantenha o modelo público e genérico. Use dados fictícios nos exemplos. Identidade visual, textos exclusivos e dados de um projeto ficam na cópia que o utiliza.
- Registre as decisões antes de implementar. Siga os requisitos aprovados e atualize `TASKS.md` a cada etapa. Combine o idioma dos commits com quem mantém o projeto.
- Use App Router, TypeScript e Tailwind CSS 4. Prefira componentes de servidor. Use os recursos de imagens e fontes do Next.js para reduzir o JavaScript no navegador.
- Valide entradas e Server Actions com Zod. Para confirmar identidade, use `getUser()`. Selecione só as colunas necessárias. Credenciais e identificadores do ambiente ficam fora da base.
- Cada arquivo em `.claude/agents/` descreve um papel. O Claude o chama como subagente. Outro agente pode ler o arquivo e seguir o papel.

## Armadilhas

- O planejamento gera o briefing, o PRD e o backlog em `docs/`. Eles ainda não acompanham o modelo. Siga `/briefing`, `/prd`, `/backlog` e `/qa-gate`. Quando existir, o backlog orienta a próxima história e recebe o andamento das tarefas.
- O middleware protege o prefixo `/dashboard`. Confira a proteção de cada rota nova. Antes de operar no Supabase, confirme o projeto do ambiente com a pessoa responsável.
- DesignOps cuida dos tokens e primitivos. Peça alterações por `/ds-manage`. Instale primitivos pela CLI do shadcn e evite edições manuais. Para componentes de negócio, crie pastas por domínio em `src/components/`.
- Use nomes de arquivo em kebab-case, exportações nomeadas em PascalCase, `cva` para variantes e `cn()` de `src/lib/utils.ts` para classes. Consulte as skills `ds-foundations` e `ds-components`.

## Como conferir

1. Rode `npm run dev`. Confira a entrada, a saída e o acesso ao painel com e sem sessão. Para a interface isolada, rode `npm run storybook`.
2. Por história, verifique os critérios de aceite e atualize as tarefas. Rode `npm run lint`, `npx tsc --noEmit` e `npm run build`.
3. Por sprint, teste a integração das histórias, procure regressões e confira a prévia.
4. Antes de publicar, siga `.agents/skills/deploy/SKILL.md` e revise segurança e acessibilidade (WCAG 2.1 AA). Teste nas duas últimas versões dos navegadores modernos. As metas são LCP abaixo de 2,5 s, CLS abaixo de 0,1 e INP abaixo de 200 ms.
