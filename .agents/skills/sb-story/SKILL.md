---
name: sb-story
description: Cria stories CSF3 para um componente seguindo as convencoes do Storybook do Vanguarda.
argument-hint: "<NomeDoComponente>"
context: fork
agent: storybook-expert
---

Crie stories para o componente **$ARGUMENTS** seguindo CSF3 e as convencoes do projeto.

## O que fazer

1. Leia o codigo-fonte do componente para entender props, variantes e estados
2. Crie o arquivo `.stories.tsx` co-localizado com o componente
3. Defina o `meta` com title (hierarquia por dominio), component, `tags: ['autodocs']`, argTypes e parameters
4. Escreva stories: Default, variantes (sizes, colors, states), composicoes e dark mode
5. Adicione interaction tests com `play` functions para elementos interativos
6. Verifique o QA checklist do agent

## Hierarquia de titles

```
Primitives/Button          # src/components/ui/button.tsx
Dashboard/StatsCard        # src/components/dashboard/stats-card.tsx
Auth/LoginForm             # src/components/auth/login-form.tsx
Shared/PageHeader          # src/components/shared/page-header.tsx
```

## Template CSF3

```typescript
import type { Meta, StoryObj } from '@storybook/react';
import { ComponentName } from './component-name';

const meta = {
  title: 'Dominio/ComponentName',
  component: ComponentName,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered', // 'padded' para grandes, 'fullscreen' para page-level
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'],
    },
  },
} satisfies Meta<typeof ComponentName>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: 'Click me',
  },
};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-4">
      {/* Renderizar todas as variantes */}
    </div>
  ),
};
```

## Convencoes

- Use `args` para props e `argTypes` para configurar controls
- Use `render` quando a story precisa de composicao/layout custom; decorators no meta/story para wrappers (padding, providers)
- Nomes descritivos: `Default`, `WithIcon`, `Disabled`, `Loading`, `AllSizes`, `DarkMode` — nunca `Story1`/`Test`
- Use Tailwind + `cn()` em render functions — sem inline styles

## Contexto

- Consulte `ds-foundations` para tokens e `ds-components` para primitivos disponiveis
- Use CSF3 com TypeScript (`Meta<typeof Component>`, `StoryObj<typeof meta>`, `satisfies`)
- Nunca modifique arquivos em `src/components/ui/`
