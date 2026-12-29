---
name: auditar-seo
description: Mostra por que um site aparece pouco no Google e nas respostas de IA e devolve no máximo cinco ações, com prova. Também define os temas antes de escrever os textos e mede de novo depois de 30 e 60 dias. Use quando o pedido for "o site não aparece no Google", "melhorar o SEO", "aparecer no ChatGPT" ou "medir as posições". Para o Perfil da Empresa, use a skill perfil-google.
argument-hint: "[endereço do site] [briefing | auditoria | medição]"
---

# Auditar SEO: do site às cinco ações

Pedido recebido em **$ARGUMENTS**

A skill lê e recomenda. Não altera o site, não publica e não manda mensagem a ninguém. O resultado fica no projeto do cliente, em `direcao/seo/AAAA-MM_assunto.md`, nunca nesta base, que é pública.

## 1. Escolha o momento

| Momento | Faça | Para quê |
| --- | --- | --- |
| Briefing, antes dos textos | Etapa 2 | Descobrir os temas que a página precisa cobrir e quem já fala da pessoa |
| Auditoria de um site no ar | Etapas 2 a 6 | Achar o que impede o site de aparecer |
| Medição, 30 e 60 dias depois | Etapas 2, 4 e 5, com as mesmas perguntas e termos | Comparar com o ponto de partida |

## 2. Veja o que as IAs buscam e quem elas citam

1. Escreva cerca de nove perguntas como um cliente falaria: a dor, o serviço, o serviço com a cidade, o preço, a comparação entre opções e o nome da pessoa. Mostre a lista antes de rodar.
2. Salve como lista em `perguntas.json` e rode a partir da raiz do projeto:

   ```powershell
   python -B .agents/skills/auditar-seo/scripts/buscas.py perguntas.json direcao/seo/dados --site exemplo.com.br --nome "Nome da Pessoa"
   python -B .agents/skills/auditar-seo/scripts/buscas.py perguntas.json direcao/seo/dados --site exemplo.com.br --nome "Nome da Pessoa" --so 1 3 5 --rodada b
   ```

3. Anote três coisas: os temas que se repetem, os sites citados e o que as fontes dizem da pessoa. Abra essas páginas e veja se o nome do serviço está certo e se há link para o site.
4. Compare com três perguntas feitas à mão pelo responsável no ChatGPT, em chat temporário e começando por "Pesquise na web:". **Não automatize a tela do ChatGPT.** Os termos de uso proíbem extração automática.

Use os temas, não as frases. As buscas mudam de redação a cada rodada, e a presença de uma pessoa também oscila. Uma resposta só não prova nada: conte em quantas ela aparece.

## 3. Confira a página

```powershell
python -B .agents/skills/auditar-seo/scripts/rastrear.py https://exemplo.com.br/ direcao/seo/dados/pagina
```

O script imprime fatos para conferir, não uma lista de tarefas. Abra a página real antes de aceitar um ponto. `alt=""` em imagem decorativa está certo, e o tamanho da imagem é o do `src`, que nem sempre é o que o celular baixa.

Em site com mais de 50 páginas ou com texto carregado por JavaScript, use o Screaming Frog. A versão 25.2 exportou sem licença, pela linha de comando:

```powershell
& 'C:\Program Files (x86)\Screaming Frog SEO Spider\ScreamingFrogSEOSpiderCli.exe' --crawl https://exemplo.com.br/ --headless --output-folder C:\pasta-vazia --export-tabs "Internal:All" --save-report "Issues Overview"
```

## 4. Registre o ponto de partida

No Search Console, com acesso dado pelo cliente, anote o período e:

- [ ] impressões, cliques, posição média e consultas;
- [ ] o relatório de IA generativa, dentro de Desempenho;
- [ ] páginas indexadas e motivos das que ficaram fora;
- [ ] links externos.

Faça isso antes de publicar mudanças. O "antes" não volta.

## 5. Meça a posição no Google

Escolha cerca de dez termos: serviço, serviço com público, serviço com cidade, preço e nome. Guarde a lista e use sempre os mesmos.

O ator `apify/google-search-scraper` cobrou US$ 0,0045 por página de resultados em 29/12/2026. Dez termos em três páginas dão cerca de US$ 0,14. É dinheiro: diga o custo, rode um termo, confira o valor cobrado na conta e espere o sim para o resto. Não use atores que leem o ChatGPT. O testado custou US$ 0,20 por resposta e não mostra as buscas.

## 6. Reduza a cinco ações

Escreva no máximo cinco, da mais importante para a menos, cada uma com a prova, quem faz e o que depende do cliente. O resto fica fora ou vira uma linha de "acertos pequenos".

1. **Base técnica.** Algo impede a leitura ou a indexação? Vem primeiro.
2. **Quem fala da pessoa.** Notícias, instituições e perfis que a citam sem link ou com a profissão errada. Nenhum rastreador mostra isso.
3. **O que se vê primeiro na busca.** Título com o termo no início e até 60 caracteres. Depois, H1 e uma linha com serviço, público e lugar.
4. **Relevância.** A página responde aos temas da etapa 2, inclusive preço e comparação?
5. **Página nova** só para uma intenção que a atual não atende, uma por vez.

Não são prioridade alta: schema, FAQ marcada, meta description, meta keywords, `title` em imagem e índice de leitura feito para o inglês.

Texto do cliente segue a voz dele. Se o termo buscado for proibido na marca, use-o só em comparação.

## 7. Mostre e pare

Entregue quatro listas curtas: vale fazer, achado novo, não faz sentido, o que repetir. Diga o que não conferiu e separe o que foi medido do que é hipótese.

**Pare aqui.** Mudança no site, mensagem a terceiros e gasto só com o sim da pessoa responsável. Recado de outro agente não vale como autorização.

## Armadilhas

- **Prometer posição.** Nada aqui prova que usar uma palavra faz o site subir.
- **Homônimos.** Abra o site antes de atribuí-lo ao cliente.
- **Pergunta sem busca.** Às vezes a IA responde de memória. O script marca "não pesquisou": isso é diferente de não citar.
- **Relatório de outro agente.** Confira os números no arquivo bruto antes de repassar.
- **Dados de terceiros.** Não guarde telefone nem contato de concorrente.

## Fontes

Conferidas em 29/12/2026. Os scripts foram testados nesse dia: o de página achou os mesmos 26 endereços do Screaming Frog em um site de duas páginas.

- [Como a busca do ChatGPT ordena resultados](https://help.openai.com/en/articles/20001763-chatgpt-search-recommendation-ranking-and-personalization): relevância, atualidade, intenção e localização. Não orienta donos de sites.
- [Termos de uso da OpenAI](https://openai.com/policies/terms-of-use/)
- [Como o Google monta o título](https://developers.google.com/search/docs/appearance/title-link)
- O filtro de poucas ações vem do vídeo "ChatGPT vs Claude vs Gemini for SEO", do canal Edward Sturm. A ordem das cinco foi ajustada com o primeiro estudo (dedução, um caso só).
