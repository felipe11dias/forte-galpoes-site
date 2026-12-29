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

**Página única.** Todo o conteúdo está em `index.html`, em seções ancoradas (`#inicio`, `#anuncios`, `#sobre`, `#consultor`, `#mural`, `#contato`). `about-us.html`, `services.html` e `contact-us.html` são só redirecionamentos para links antigos. Telefone e e-mail se repetem em `index.html` (links e JSON-LD), `anuncios.js`, `scriptContactUsPHP.js` e `mailer.php`.

**Anúncios e mural.** `assets/js/anuncios.js` lê `assets/data/anuncios.json` e `assets/data/mural.json` e monta destaques, listas, detalhes e mural:

- Há duas listas com o mesmo código (`criarLista`, configurada em `LISTAS`): `principal` mostra **somente galpões e terrenos**, por decisão do projeto; `consultor` mostra tudo, inclusive veículos e peças. O HTML de cada uma é um `[data-lista]` com elementos `[data-parte]`.
- O hash da URL controla os detalhes: `#anuncio-<id>` abre o modal, e fechar ou voltar restaura o endereço (`sincronizar()`). Mudanças no modal precisam preservar esse ciclo com o histórico.
- `id` é o código do OLX e o nome da pasta em `assets/img/anuncios/<id>/`, com `capa.webp` (card) e `01.webp` em diante; `fotos` precisa bater com a quantidade de arquivos numerados.
- `olx` guarda os valores originais do anúncio. Os campos exibidos podem divergir de propósito, porque a descrição prevalece quando o campo do OLX está errado.
- Os textos vêm do OLX: insira sempre com `textContent` (helper `el()`), nunca como HTML.
- Os ícones são `<symbol id="i-...">` no início do `index.html`.
- Os destaques do início são os ids de `destaques` em `mural.json`; se um sair do ar, entra o galpão mais recente.
- **Atualização diária:** uma tarefa agendada no app do Claude lê o OLX pelo navegador (o OLX responde 403 a scripts) usando `.claude/anuncios/coletar.js` e grava com `.claude/anuncios/atualizar.mjs` (`comparar`, `aplicar`, `conferir`). `estado.json` guarda a assinatura de cada anúncio lido; não edite à mão. Para mudar um anúncio, use `aplicar`, que também baixa fotos e atualiza o sitemap. A tarefa faz commit e push na `main` só desses dados, e exige a pasta na `main` e sem mudanças pendentes.

**Páginas órfãs.** `blog*.html`, `pricing.html`, `terms-conditions.html` e `index-rtl.html` vêm do template original. Por decisão do projeto, não devem ser removidas; mantenha-as com `noindex, nofollow` e fora do `sitemap.xml`.

**CSS em duas camadas**, carregadas nesta ordem:

1. `assets/css/main.min.css`: Bootstrap customizado, compilado de `assets/scss/main.scss` (`_variables` → `_utilities` → bootstrap → `styles`). Não editar à mão.
2. `assets/css/style.css`: escrito à mão, sem compilação. É o lugar de animações e ajustes pontuais (`.navbar-glass`, `.hover-lift`) e de todo o visual do início, dos anúncios, do mural e do contato.

**JavaScript.** `assets/js/scripts.js` é compartilhado por todas as páginas e ativa cada recurso conforme o elemento existir (`#typed`, `.glideTeam`, `#checkboxPrice` etc.). Typed e Glide só são carregados nas páginas que os usam: ao adicionar um desses elementos a uma página, inclua também a biblioteca antes de `scripts.js`, senão o script quebra.

**Formulário de contato.** Apesar do nome, `assets/php/scriptContactUsPHP.js` monta um link `mailto:`, solução provisória. O envio por `assets/php/mailer.php` está desativado; para reativá-lo, note que o formulário usa os campos `subject` e `body`, e o PHP espera `subjectForm`, `messageForm` e `phoneForm`.

## Convenções a preservar

- `index.html` tem `title`, `description`, canonical, Open Graph, Twitter Card e JSON-LD. Ao alterar o conteúdo de forma relevante, atualize o `<lastmod>` no `sitemap.xml`.
- Um `<h1>` por página, `alt` descritivo, skip-link e `aria-label` em ícones; animações devem respeitar `prefers-reduced-motion`.
- Imagens de fundo com até 1920px, em JPEG progressivo, e lazy loading abaixo da dobra.
