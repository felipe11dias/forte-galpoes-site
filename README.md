# Forte Galpões — Site Oficial

Landing page institucional da **Forte Galpões**, consultoria imobiliária especializada em galpões industriais, empresariais e terrenos em Fortaleza/CE e região.

🌐 **Produção:** [https://fortegalpoes.com](https://fortegalpoes.com)

## Intuito do projeto

O site é o canal digital de captação de clientes da consultoria. Seus objetivos são:

1. **Visibilidade em mecanismos de busca** — SEO completo (metadados, dados estruturados, sitemap) para ranquear em pesquisas por galpões e terrenos na região;
2. **Conversão via WhatsApp** — o principal canal de negócio; o site direciona o visitante para contato direto com o consultor (botão flutuante, links com mensagem pré-preenchida);
3. **Vitrine de anúncios** — os anúncios do perfil no OLX, com fotos, filtros e página de detalhes;
4. **Apresentação dos serviços** — consultoria imobiliária, projeto e licença AVCB e porta-paletes.

## Stack e arquitetura

Site **100% estático** — sem framework JavaScript, sem etapa de build obrigatória para servir as páginas. A arquitetura prioriza simplicidade, performance e hospedagem barata (cPanel).

| Camada | Tecnologia |
|---|---|
| Marcação | HTML5 semântico, página única (`index.html`) |
| Estilo | Bootstrap 5.2 customizado via SCSS + CSS próprio |
| Conteúdo | JSON estático em `assets/data/` (anúncios e mural) |
| Interações | JavaScript vanilla + Bootstrap (modal, carrossel), AOS (scroll) |
| Fonte | Roboto (Google Fonts, com `preconnect` e pesos reduzidos) |
| Analytics | Google tag (gtag.js) |
| Deploy | cPanel via `.cpanel.yml` (cópia direta para `public_html`) |

### Estrutura de diretórios

```
ForteGalpoes/
├── index.html              # Página principal: início com anúncios, sobre, consultor, mural e contato
├── anuncios-mauricio.html  # Todos os anúncios do consultor
├── about-us.html           # Redireciona para index.html#sobre
├── services.html           # Redireciona para index.html#sobre
├── contact-us.html         # Redireciona para index.html#contato
├── robots.txt              # Diretivas de crawling + referência ao sitemap
├── sitemap.xml             # Mapa do site (página inicial e anúncios do consultor)
├── site.webmanifest        # Manifest PWA básico (nome, ícones, cores)
├── .cpanel.yml             # Pipeline de deploy (cópia para public_html)
└── assets/
    ├── css/
    │   ├── main.min.css    # Bootstrap customizado COMPILADO (não editar à mão)
    │   └── style.css       # Estilos próprios: animações, hero, navbar glass, WhatsApp flutuante
    ├── scss/               # Design system (fonte do main.min.css)
    │   ├── _variables.scss # Tokens: cores da marca, espaçamentos, componentes
    │   ├── _utilities.scss # Utilitários extras
    │   └── main.scss       # Entry point da compilação
    ├── data/               # anuncios.json e mural.json (conteúdo editável)
    ├── js/anuncios.js      # Lista, filtros, detalhes dos anúncios e mural
    ├── js/scripts.js       # Comportamentos: navbar glass, back-to-top, AOS, Typed, Glide
    ├── library/            # Bibliotecas locais (Bootstrap, AOS, Typed, Glide)
    ├── img/anuncios/<id>/  # Fotos de cada anúncio: capa.webp, 01.webp, 02.webp...
    ├── img/, logo/, media/ # Imagens, logotipos e mídia
    └── php/                # Script do formulário de contato (e-mail)
```

### Anúncios e mural

- **`assets/data/anuncios.json`**: um item por anúncio. `id` é o código do OLX e o nome da pasta de fotos; `fotos` é a quantidade de imagens. Os detalhes mostram `texto` (parágrafos), `ficha`, `destaques` e `condicoes`, tratados a partir de `descricao`, que guarda o original e não é exibida. O bloco `olx` guarda os valores originais do anúncio, para comparação, e não é exibido. Atualize `atualizadoEm` a cada revisão.
- **`assets/data/mural.json`**: avisos, serviços, dúvidas frequentes e galeria. Os campos `anuncio` e `galeria` usam códigos de anúncios existentes.
- Cada anúncio tem link próprio: `https://fortegalpoes.com/#anuncio-<id>`.
- A lista principal mostra só galpões e terrenos; a página do consultor (`anuncios-mauricio.html`) mostra todos os anúncios, inclusive veículos e peças.
- `destaques`, em `mural.json`, define os anúncios que abrem a lista principal.
- Uma tarefa agendada no app do Claude confere o OLX todos os dias e atualiza estes arquivos com as ferramentas de `.claude/anuncios/`. Ela só roda com o computador ligado e o app aberto, e envia as mudanças para a `main`.

### Páginas órfãs do template

Os arquivos `blog*.html`, `pricing.html`, `terms-conditions.html` e `index-rtl.html` são herança do template original. **Não devem ser removidos** (decisão do projeto), mas carregam `<meta name="robots" content="noindex, nofollow">` e ficam fora do `sitemap.xml` para não interferirem no SEO.

## Design system

Os tokens visuais vivem em [`assets/scss/_variables.scss`](assets/scss/_variables.scss):

| Token | Valor | Uso |
|---|---|---|
| `$primary` | `#FC9E00` (laranja) | Cor da marca, CTAs, destaque do hero |
| `$dark` | `#101d2d` (azul-escuro) | Seções escuras, navbar glass, `theme-color` |
| `$info` | `#FEFE62` (amarelo) | Botões secundários e textos de destaque em fundo escuro |
| `$secondary` | `rgb(51, 65, 85)` | Textos de apoio |
| `$light` | `#f0f2f5` | Fundos claros, rodapé |

Para alterar o tema, edite as variáveis SCSS e recompile (requer [Sass](https://sass-lang.com/install)):

```bash
cd assets/scss
npm install        # instala o Bootstrap 5.2 (dependência da compilação)
npm run build      # compila main.scss → ../css/main.min.css (watch + compressed)
```

> Estilos pontuais (animações, classes utilitárias próprias) ficam em `assets/css/style.css` e **não** exigem compilação.

## SEO e descobribilidade

A página inicial contém:

- `<title>` e `meta description` em pt-BR;
- `canonical`, Open Graph (previews no WhatsApp/Facebook/LinkedIn) e Twitter Card;
- Dados estruturados **JSON-LD**: `RealEstateAgent` + `WebSite`;
- `robots.txt` e `sitemap.xml` na raiz.

Após cada deploy relevante, atualize o `<lastmod>` do `sitemap.xml`. O sitemap deve estar cadastrado no [Google Search Console](https://search.google.com/search-console) e no [Bing Webmaster Tools](https://www.bing.com/webmasters) (que alimenta também o Yahoo).

## Acessibilidade e performance

- `lang="pt-BR"`, hierarquia de headings correta (um `<h1>` por página), `alt` descritivos, skip-link e `aria-label` nos ícones;
- Animações respeitam `prefers-reduced-motion`;
- Imagens de fundo comprimidas (≤ 1920px, JPEG progressivo), `preload` da imagem do hero, `preconnect` para Google Fonts e lazy loading abaixo da dobra.

## Desenvolvimento local

Não há build para rodar o site — basta servir os arquivos estáticos:

```bash
python -m http.server 8765
# http://localhost:8765
```

## Deploy

O push na `main` não publica sozinho. No cPanel, em Git Version Control → Manage → Pull or Deploy, clique em **Update from Remote** e depois em **Deploy HEAD Commit**. O deploy ([`.cpanel.yml`](.cpanel.yml)) copia **todos os arquivos do repositório** para `public_html`. Atenção: qualquer arquivo commitado vai para produção.

## Contato do negócio

- **Consultor:** Mauricio Mac Dowell
- **WhatsApp:** +55 (85) 98819-7244
- **E-mail:** mamaucar@gmail.com
