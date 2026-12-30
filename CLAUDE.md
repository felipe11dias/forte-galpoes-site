# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Site institucional da Forte Galpões (consultoria imobiliária de galpões e terrenos em Fortaleza/CE), publicado em https://fortegalpoes.com. HTML estático, conteúdo em pt-BR; o objetivo do site é SEO local e conversão via WhatsApp. O [README.md](README.md) detalha design tokens, SEO e estrutura de diretórios.

## Comandos

```bash
# Servir localmente (mesma configuração "static-site" de .claude/launch.json)
python -m http.server 8765

# Recompilar o CSS após alterar assets/scss/*.scss (execução única)
cd assets/scss
npx sass main.scss:../css/main.min.css --style compressed
```

- Não há testes nem lint (`npm test` é um placeholder que falha).
- `npm run build` e `npm run sass` rodam em modo `--watch` e não terminam. Ambos exigem o `sass` instalado globalmente; ele não está nas dependências do `package.json`.
- `assets/scss/node_modules/bootstrap` (5.2.2) **está versionado** e é a fonte da compilação. O `package.json` pede `^5.2.2` sem lockfile, então `npm install` pode trocar a versão e alterar arquivos versionados; o JS em `assets/library/bootstrap` também é 5.2.2.

## Deploy

O deploy do cPanel (`.cpanel.yml`) faz `cp -R ./*` para `public_html`. **O push na `main` do GitHub não o aciona sozinho** (verificado em 29/12/2026): é preciso, no cPanel, abrir Git Version Control → Manage → Pull or Deploy, clicar em Update from Remote e depois em Deploy HEAD Commit, ou ter um cron que faça isso.

- Tudo que for commitado fora de dotfiles da raiz fica **público**, inclusive este arquivo e o README.
- A cópia não remove nada: arquivos apagados ou renomeados no repositório continuam no servidor.

## Arquitetura

**Páginas.** Quase todo o conteúdo está em `index.html`, em seções ancoradas (`#inicio`, que contém a busca e `#anuncios`, `#sobre`, `#consultor`, `#mural`, `#contato`). `anuncios-mauricio.html` traz todos os anúncios do consultor. Topo, rodapé, ícones e o modal de detalhes estão repetidos nas duas: altere ambas. `about-us.html`, `services.html` e `contact-us.html` são só redirecionamentos para links antigos. Telefone e e-mail se repetem em `index.html` (links e JSON-LD), `anuncios.js`, `scriptContactUsPHP.js` e `mailer.php`.

**Anúncios e mural.** `assets/js/anuncios.js` lê `assets/data/anuncios.json` e `assets/data/mural.json` e monta destaques, listas, detalhes e mural:

- Há duas listas com o mesmo código (`criarLista`, configurada em `LISTAS`): `principal` (`index.html`) mostra **somente galpões e terrenos**, por decisão do projeto; `consultor` (`anuncios-mauricio.html`) mostra tudo, inclusive veículos e peças. O HTML de cada uma é um `[data-lista]` com elementos `[data-parte]`.
- O hash da URL controla os detalhes: `#anuncio-<id>` abre o modal, e fechar ou voltar restaura o endereço (`sincronizar()`). Mudanças no modal precisam preservar esse ciclo com o histórico.
- `id` é o código do OLX e o nome da pasta em `assets/img/anuncios/<id>/`, com `capa.webp` (card) e `01.webp` em diante; `fotos` precisa bater com a quantidade de arquivos numerados.
- `olx` guarda os valores originais do anúncio. Os campos exibidos podem divergir de propósito, porque a descrição prevalece quando o campo do OLX está errado.
- A tela de detalhes fala só do que é anunciado, por decisão do projeto: usa os textos tratados `texto`, `ficha`, `destaques`, `condicoes` e `nota`, sem contato, propaganda nem outros produtos citados no anúncio. `descricao` é o original do OLX e não aparece no site. Carros não têm `ficha`: a tela usa `caracteristicas`.
- As mensagens de WhatsApp mudam com o contexto: anúncios levam título, código e link `#anuncio-<id>`; os links fixos têm o texto no próprio `href`; os botões com `data-whatsapp-contexto` (topo e flutuante) trocam a mensagem no clique, conforme a seção visível e a busca (`mensagemDoContexto`).
- O caminho de navegação dos detalhes (`desenharTrilha`) usa `?categoria=<id>`, aceito pelas duas listas.
- Os textos vêm do OLX: insira sempre com `textContent` (helper `el()`), nunca como HTML.
- Os ícones são `<symbol id="i-...">` no início do `index.html`.
- Os ids de `destaques`, em `mural.json`, abrem a lista principal; os que saírem do ar são ignorados.
- Não use fotos de `assets/img/anuncios/` fora dos anúncios: a pasta some quando o anúncio sai do ar. A imagem do início é uma cópia em `assets/img/bg/inicio.webp`.
- **Atualização semanal** (segundas, 8h): uma tarefa agendada no app do Claude lê o OLX pelo navegador (o OLX responde 403 a scripts) usando `.claude/anuncios/coletar.js` e grava com `.claude/anuncios/atualizar.mjs` (`comparar`, `aplicar`, `conferir`). `estado.json` guarda a assinatura de cada anúncio lido; não edite à mão. Para mudar um anúncio, use `aplicar`, que também baixa fotos e atualiza o sitemap. A tarefa faz commit e push na `main` só desses dados, e exige a pasta na `main` e sem mudanças pendentes.

**Páginas órfãs.** `blog*.html`, `pricing.html`, `terms-conditions.html` e `index-rtl.html` vêm do template original. Por decisão do projeto, não devem ser removidas; mantenha-as com `noindex, nofollow` e fora do `sitemap.xml`.

**CSS em duas camadas**, carregadas nesta ordem:

1. `assets/css/main.min.css`: Bootstrap customizado, compilado de `assets/scss/main.scss` (`_variables` → `_utilities` → bootstrap → `styles`). Não editar à mão.
2. `assets/css/style.css`: escrito à mão, sem compilação. É o lugar de animações e ajustes pontuais (`.navbar-glass`, `.hover-lift`) e de todo o visual do início, dos anúncios, do mural e do contato.

**JavaScript.** `assets/js/scripts.js` é compartilhado por todas as páginas e ativa cada recurso conforme o elemento existir (`#typed`, `.glideTeam`, `#checkboxPrice` etc.). Typed e Glide só são carregados nas páginas que os usam: ao adicionar um desses elementos a uma página, inclua também a biblioteca antes de `scripts.js`, senão o script quebra.

**Formulário de contato.** `assets/php/scriptContactUsPHP.js` envia por `fetch` para `assets/php/mailer.php`, que usa `mail()` e responde em JSON. Os estados `enviando`, `enviado` e `falhou` em `#caixaFormulario` controlam a animação; na falha, a pessoa recebe links de WhatsApp e `mailto:`.

- A hospedagem responde 409 ao primeiro acesso a um PHP, até o navegador executar um script que cria um cookie. `confirmarVisita()` resolve isso com um iframe; não remova.
- O remetente precisa ser de `@fortegalpoes.com` (SPF); o e-mail do visitante vai em `Reply-To`.
- `python -m http.server` não executa PHP: localmente, o formulário cai no estado de falha. Para testar, use `php -S` com um `sendmail_path` falso.

## Convenções a preservar

- `index.html` tem `title`, `description`, canonical, Open Graph, Twitter Card e JSON-LD. Ao alterar o conteúdo de forma relevante, atualize o `<lastmod>` no `sitemap.xml`.
- Um `<h1>` por página, `alt` descritivo, skip-link e `aria-label` em ícones; animações devem respeitar `prefers-reduced-motion`.
- Imagens de fundo com até 1920px, em JPEG progressivo, e lazy loading abaixo da dobra.
