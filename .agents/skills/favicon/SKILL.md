---
name: favicon
description: Gera e valida os ícones de um site Next.js para a busca do Google, a aba do navegador e o celular. Use ao preparar um site para publicação ou quando o ícone aparece pequeno, cortado ou com fundo branco.
argument-hint: "[simbolo.svg] [cor-de-fundo] [cor-do-simbolo]"
---

# Favicon do site

Pedido recebido em **$ARGUMENTS**

Use o App Router com as dependências do projeto já instaladas. O script usa o `sharp` do projeto e o leitor de HTML que acompanha o Next. Rode os comandos na raiz do site. Se a skill estiver em outro lugar, use o caminho completo de `scripts/favicon.mjs` e passe `--projeto "caminho da raiz do site"`. Coloque caminhos com espaços entre aspas.

Para testar a remoção segura em pastas temporárias, rode `node --test .agents/skills/favicon/scripts/favicon.test.mjs` na raiz de um site com o `sharp` instalado.

## 1. Confira o material

- Separe um SVG só com o símbolo, sem texto nem fundo. O script pinta a forma toda de uma cor. Se as cores separam partes do desenho, peça a versão de uma cor aprovada pela marca.
- Escolha duas cores da marca em `#RRGGBB`, com contraste de pelo menos 3 para 1.
- Escolha uma pasta para a prancha e as cópias, fora dos repositórios. Use uma pasta própria para cada proposta.

Se faltar algum item, pergunte antes de gerar.

## 2. Gere os ícones

Substitua os caminhos e as cores pelos valores escolhidos.

```bash
node .agents/skills/favicon/scripts/favicon.mjs gerar --simbolo "simbolo.svg" --fundo "#123456" --cor "#ffffff" --prancha "../prancha-favicon"
```

O Next usa `app/` na raiz ou `src/app/`. Se as duas pastas existirem, o script para. O Next dá prioridade a `app/`. Confira qual estrutura o projeto deve usar antes de continuar.

O script cria ou substitui somente estes três arquivos na pasta do aplicativo. O Next gera as tags de ícone.

| Arquivo | Tamanhos |
| --- | --- |
| `favicon.ico` | 48, 96 e 192 px, com PNGs RGBA de 8 bits |
| `icon.png` | 192 px |
| `apple-icon.png` | 180 px |

### Se houver outros ícones

Por padrão, o script lista os conflitos e para sem gravar nada. Confira a lista com a pessoa responsável.

- Para retirar as imagens antigas autorizadas, repita o comando com `--remover-antigos`. A opção vale só para imagens estáticas reconhecidas pelo Next na raiz de `app/` ou `src/app/`, como `icon.svg` e `icon2.png`.
- Arquivos de código (`.ts`, `.tsx`, `.js` e `.jsx`) e favicons convencionais em `public/` exigem revisão manual. Enquanto houver esses conflitos, a geração para mesmo com a opção. O script nunca apaga esses arquivos.
- Confira também `metadata.icons` e as tags da página. Uma imagem de interface como `public/icon-search.svg` não é tratada como favicon só pelo nome.

Antes de trocar ou remover um arquivo, o script guarda e confere uma cópia em `antes/`, dentro da pasta da prancha. Se o ICO anterior for ilegível, a cópia fica guardada e a prancha mostra só a proposta nova.

## 3. Valide o resultado

```bash
node .agents/skills/favicon/scripts/favicon.mjs validar
```

O comando verifica os três arquivos, o formato real, as entradas do ICO e suas dimensões. Reprova arquivos ausentes, o favicon padrão da base, conflitos, transparência, imagens fora do quadrado ou arquivos cuja maior imagem tenha menos de 48 px.

A medição estima a cor do fundo pela borda e a do desenho pela cor predominante, sem contar pixels isolados. O símbolo precisa ter contraste mínimo de 3 para 1, ocupar pelo menos 70% do lado e caber em 95% do raio do círculo central.

A ocupação desejada é 88%. Use `--ocupacao` com um valor de `0.70` a `0.95`. Perto do máximo, o script reserva uma pequena margem para os cantos dos pixels na versão de 48 px. A medida final pode variar com o tamanho. Se a validação falhar, corrija a causa e gere de novo.

## 4. Mostre a prancha e aguarde aprovação

Abra `prancha.png` em 100% de zoom. Compare 16, 28, 48 e 96 px em fundo claro e escuro. As linhas marcadas como “pior” simulam o ícone reduzido sobre um círculo branco.

- [ ] Quem conhece a marca reconhece o símbolo em 28 px.
- [ ] O ícone se destaca nos dois fundos.
- [ ] O desenho continua visível na simulação reduzida.

Se os detalhes sumirem, experimente aumentar a ocupação ou trocar as cores por outro par aprovado. Se necessário, procure uma versão reduzida da marca. Não redesenhe nem corte o símbolo por conta própria.

Mostre a prancha, o resultado da validação e qualquer dúvida que reste. Aguarde autorização para publicar.

## 5. Confira a página

Para testar localmente, rode `npm run build`, inicie `npm run start` e use a URL local. Encerre o servidor ao terminar. Depois da publicação, repita com o domínio do site.

```bash
node .agents/skills/favicon/scripts/favicon.mjs validar --projeto . --url https://example.com
```

O leitor considera as tags de ícone no `head` do HTML recebido, inclusive atributos sem aspas. Ignora comentários e não executa JavaScript. A skill exige links para o ícone do site e para o da Apple. O comando baixa os ícones e repete as medições. Com `--projeto`, também compara os arquivos publicados com os locais.

Confira o `robots.txt` e os redirecionamentos. No Search Console, inspecione a página inicial e solicite a indexação. Se faltar acesso, peça a quem administra o site. Confira a busca depois de alguns dias.

## O que o Google pede

Segundo a [documentação do Google sobre favicons na busca](https://developers.google.com/search/docs/appearance/favicon-in-search), consultada em 28/12/2026, valem as seguintes orientações.

- Use um ícone quadrado de pelo menos 8×8 px. O Google recomenda mais de 48×48 px.
- Os formatos listados são BMP, GIF, ICO, PNG, JPEG, PPM e TIFF. SVG fica fora da lista.
- Declare o ícone no cabeçalho da página inicial. Os valores aceitos para `rel` são `icon`, `shortcut icon`, `apple-touch-icon` e `apple-touch-icon-precomposed`.
- O Google exibe um favicon por nome de host. Use um símbolo representativo da marca e uma URL estável. Libere a página inicial e seus redirecionamentos para o Googlebot e o ícone para o Googlebot-Image.
- O rastreamento pode levar dias ou semanas. A exibição não é garantida.

Os três arquivos, o fundo opaco, os limites de contraste e ocupação e as simulações de recorte são critérios desta skill. O Google não promete um recorte específico nem preferência pelo ícone da Apple.
