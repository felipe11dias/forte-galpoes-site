// Listas de anúncios, detalhes e mural. Usado por index.html e anuncios-mauricio.html.
// Dados: assets/data/anuncios.json e assets/data/mural.json.
// Todo texto dos dados entra via textContent, nunca como HTML.
(() => {
    const WHATSAPP = 'https://wa.me/5585988197244?text=';
    const SITE = 'https://fortegalpoes.com/';
    const FOTOS = './assets/img/anuncios/';
    const PREFIXO = '#anuncio-';
    const CATEGORIAS = {
        galpoes: 'Galpões',
        terrenos: 'Terrenos',
        predios: 'Prédios e salas',
        casas: 'Casas e apartamentos',
        veiculos: 'Veículos e peças',
        outros: 'Outros'
    };

    const $ = id => document.getElementById(id);
    if (!document.querySelector('[data-lista]')) return;

    const elModal = $('modalAnuncio');
    const modal = new bootstrap.Modal(elModal);
    // A lista principal (index.html) só tem galpões e terrenos; a do consultor (anuncios-mauricio.html) tem tudo.
    const LISTAS = {
        principal: { categorias: ['galpoes', 'terrenos'], porPagina: 8, colunas: 'col-sm-6 col-lg-3' },
        consultor: { categorias: Object.keys(CATEGORIAS), porPagina: 12, colunas: 'col-6 col-md-4 col-xl-3', recentes: true }
    };
    const listas = {};
    let anuncios = [];
    let atual = null;
    let abertoPorClique = false;
    let aposFechar = null; // destino escolhido no caminho de navegação dos detalhes
    let focoAnterior = null;

    // ---------- utilitários ----------

    function el(tag, props = {}, ...filhos) {
        const no = document.createElement(tag);
        for (const [chave, valor] of Object.entries(props)) {
            if (valor === undefined || valor === null || valor === false) continue;
            if (chave === 'class') no.className = valor;
            else if (chave.startsWith('on')) no.addEventListener(chave.slice(2), valor);
            else no.setAttribute(chave, valor === true ? '' : valor);
        }
        no.append(...filhos.flat().filter(f => f !== null && f !== undefined && f !== false && f !== ''));
        return no;
    }

    function icone(nome, classe = '') {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        const use = document.createElementNS(ns, 'use');
        svg.setAttribute('class', `icone ${classe}`);
        svg.setAttribute('aria-hidden', 'true');
        use.setAttribute('href', `#i-${nome}`);
        svg.append(use);
        return svg;
    }

    const normalizar = texto => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/(\d)\.(?=\d{3})/g, '$1').replace(/m²/g, 'm2').replace(/(\d) (?=m2)/g, '$1').replace(/-/g, ' ');
    const moeda = valor => 'R$ ' + valor.toLocaleString('pt-BR');
    const data = iso => iso.split('-').reverse().join('/');
    const foto = (anuncio, n) => `${FOTOS}${anuncio.id}/${String(n).padStart(2, '0')}.webp`;
    const linkWhatsapp = mensagem => WHATSAPP + encodeURIComponent(mensagem);
    const linkAnuncio = id => `${SITE}${PREFIXO}${id}`;
    const mensagemAnuncio = a =>
        `Olá! Vi no site o anúncio "${a.titulo}" (código ${a.id}) e gostaria de mais informações.\n${linkAnuncio(a.id)}`;

    // Mensagens dos botões fixos ([data-whatsapp-contexto]) em cada seção do index.html.
    // No início, em #anuncios e na página do consultor, vale o texto do HTML ou a busca feita.
    const MENSAGENS = {
        sobre: 'Olá! Li sobre a Forte Galpões no site e gostaria de saber como vocês podem me ajudar.',
        consultor: 'Olá, Mauricio! Vi o seu perfil de consultor no site da Forte Galpões e gostaria de conversar.',
        mural: 'Olá! Vi o mural do site da Forte Galpões e gostaria de mais informações.',
        contato: 'Olá! Vim pela área de contato do site da Forte Galpões e gostaria de um orçamento.'
    };

    function mensagemDoContexto() {
        const secao = Object.keys(MENSAGENS).filter(id => $(id)?.getBoundingClientRect().top <= innerHeight / 2).pop();
        if (secao) return MENSAGENS[secao];
        const pedido = Object.values(listas)[0]?.pedido();
        return pedido && `Olá! Estou procurando no site da Forte Galpões: ${pedido}. Pode me ajudar?`;
    }

    // pointerdown cobre também o botão do meio; click cobre o teclado
    function prepararWhatsapp() {
        for (const link of document.querySelectorAll('[data-whatsapp-contexto]')) {
            const padrao = link.href;
            const atualizar = () => {
                const mensagem = mensagemDoContexto();
                link.href = mensagem ? linkWhatsapp(mensagem) : padrao;
            };
            link.addEventListener('pointerdown', atualizar);
            link.addEventListener('click', atualizar);
        }
    }

    function precos(a) {
        if (a.sobConsulta) return [el('span', { class: 'preco-valor' }, 'Sob consulta')];
        const linhas = [];
        const ambos = a.aluguel && a.venda;
        if (a.aluguel) linhas.push(['Aluguel', moeda(a.aluguel), '/mês']);
        if (a.venda) linhas.push(['Venda', moeda(a.venda), '']);
        return linhas.map(([rotulo, valor, sufixo]) => el('span', { class: 'preco-linha' },
            a.imovel && el('span', { class: 'preco-rotulo' }, rotulo),
            !ambos && a.precoAnterior && el('del', { class: 'preco-anterior' }, moeda(a.precoAnterior)),
            el('span', { class: 'preco-valor' }, valor, sufixo && el('small', {}, sufixo))
        ));
    }

    // ---------- lista e filtros ----------

    function card(a, colunas) {
        return el('div', { class: colunas },
            el('a', {
                class: 'card-anuncio hover-lift', href: PREFIXO + a.id,
                onclick: evento => { if (cliqueSimples(evento)) { evento.preventDefault(); abrir(a.id); } }
            },
                el('span', { class: 'card-foto' },
                    el('img', { src: `${FOTOS}${a.id}/capa.webp`, alt: '', loading: 'lazy' }),
                    a.selo && el('span', { class: 'selo' }, a.selo),
                    el('span', { class: 'card-fotos' }, icone('fotos'), String(a.fotos), el('span', { class: 'visually-hidden' }, ' fotos'))
                ),
                el('span', { class: 'card-texto' },
                    el('strong', { class: 'card-titulo' }, a.titulo),
                    el('span', { class: 'card-info' }, icone('local'), a.local),
                    a.area && el('span', { class: 'card-info' }, icone('area'), a.area),
                    el('span', { class: 'card-preco' }, precos(a))
                )
            )
        );
    }

    const cliqueSimples = e => !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button);

    // primeiros: ids que abrem a lista ("destaques" em mural.json)
    function criarLista(nome, primeiros = []) {
        const { categorias, porPagina, colunas, recentes } = LISTAS[nome];
        const raiz = document.querySelector(`[data-lista="${nome}"]`);
        const parte = p => raiz.querySelector(`[data-parte="${p}"]`);
        const filtro = { busca: '', negocio: '', categoria: '', limite: porPagina };
        const itens = anuncios.filter(a => categorias.includes(a.categoria));
        if (recentes) itens.sort((a, b) => b.data.localeCompare(a.data));
        const posicao = a => (primeiros.indexOf(a.id) + 1) || primeiros.length + 1;
        itens.sort((a, b) => posicao(a) - posicao(b));

        // Filtros em uso, para as mensagens de WhatsApp. Ex.: galpões, para alugar, "Passaré"
        const pedido = () => [
            filtro.categoria && CATEGORIAS[filtro.categoria].toLowerCase(),
            { aluguel: 'para alugar', venda: 'para comprar' }[filtro.negocio],
            filtro.busca.trim() && `"${filtro.busca.trim()}"`
        ].filter(Boolean).join(', ');

        function desenhar() {
            const termos = normalizar(filtro.busca).split(/\s+/).filter(Boolean);
            const encontrados = itens.filter(a =>
                (!filtro.categoria || a.categoria === filtro.categoria) &&
                (!filtro.negocio || a[filtro.negocio]) &&
                termos.every(t => a.indice.includes(t)));
            const visiveis = encontrados.slice(0, filtro.limite);
            parte('itens').replaceChildren(...visiveis.map(a => card(a, colunas)));
            parte('mais').hidden = visiveis.length >= encontrados.length;
            parte('contagem').textContent = encontrados.length
                ? `Mostrando ${visiveis.length} de ${encontrados.length} ${encontrados.length === 1 ? 'anúncio' : 'anúncios'}`
                : 'Nenhum anúncio com esses filtros.';
            if (!encontrados.length) {
                parte('itens').append(el('div', { class: 'col-12 text-center py-5' },
                    el('p', { class: 'lead' }, 'Temos outras opções além das publicadas.'),
                    el('a', {
                        class: 'btn btn-primary', target: '_blank', rel: 'noopener',
                        href: linkWhatsapp(`Olá! Procurei no site da Forte Galpões e não encontrei: ${pedido()}. Pode me ajudar?`)
                    }, 'Perguntar no WhatsApp')
                ));
            }
            for (const botao of parte('categorias')?.children ?? []) {
                botao.setAttribute('aria-pressed', String(botao.dataset.categoria === filtro.categoria));
            }
        }

        function filtrar(mudanca) {
            Object.assign(filtro, { limite: porPagina }, mudanca);
            if (parte('busca').value !== filtro.busca) parte('busca').value = filtro.busca;
            parte('negocio').value = filtro.negocio;
            if (parte('categoria')) parte('categoria').value = filtro.categoria;
            desenhar();
        }

        parte('categorias')?.append(...['', ...categorias].map(id => el('button', {
            type: 'button', class: 'categoria', 'data-categoria': id, onclick: () => filtrar({ categoria: id })
        }, id ? CATEGORIAS[id] : 'Todos', el('span', {}, String(itens.filter(a => !id || a.categoria === id).length)))));
        parte('busca').addEventListener('input', e => filtrar({ busca: e.target.value }));
        parte('negocio').addEventListener('change', e => filtrar({ negocio: e.target.value }));
        parte('categoria')?.addEventListener('change', e => filtrar({ categoria: e.target.value }));
        raiz.querySelector('form').addEventListener('submit', e => {
            e.preventDefault();
            $('anuncios').scrollIntoView();
        });
        for (const botao of raiz.querySelectorAll('[data-busca]')) {
            botao.addEventListener('click', () => {
                filtrar({ busca: botao.dataset.busca, negocio: '', categoria: '' });
                $('anuncios').scrollIntoView();
            });
        }
        parte('mais').addEventListener('click', () => {
            const primeiroNovo = filtro.limite;
            filtro.limite += porPagina;
            desenhar();
            parte('itens').children[primeiroNovo]?.querySelector('a').focus({ preventScroll: true });
        });
        // ?categoria=<id>: usado pelos links dos detalhes entre as duas páginas
        const inicial = new URLSearchParams(location.search).get('categoria');
        filtrar({ categoria: categorias.includes(inicial) ? inicial : '' });
        return { filtrar, pedido };
    }

    // ---------- detalhes ----------

    function galeria(a) {
        const imagens = Array.from({ length: a.fotos }, (_, i) => el('img', {
            alt: `${a.titulo}, foto ${i + 1} de ${a.fotos}`, 'data-src': foto(a, i + 1)
        }));
        const carregar = i => {
            for (const n of [i, i + 1, i - 1]) {
                const img = imagens[(n + a.fotos) % a.fotos];
                if (!img.getAttribute('src')) img.src = img.dataset.src;
            }
        };
        carregar(0);
        const contador = el('span', { class: 'galeria-contador' }, `1 / ${a.fotos}`);
        const carrossel = el('div', { class: 'carousel slide galeria-anuncio', id: 'carrosselAnuncio', 'aria-label': 'Fotos do anúncio', tabindex: '0' },
            el('div', { class: 'carousel-inner' }, imagens.map((img, i) => el('div', { class: `carousel-item${i ? '' : ' active'}` }, img))),
            a.fotos > 1 && ['prev', 'next'].map(lado => el('button', {
                class: `carousel-control-${lado}`, type: 'button', 'data-bs-target': '#carrosselAnuncio', 'data-bs-slide': lado,
                'aria-label': lado === 'prev' ? 'Foto anterior' : 'Próxima foto'
            }, el('span', { class: `carousel-control-${lado}-icon`, 'aria-hidden': 'true' }))),
            contador
        );
        carrossel.addEventListener('slide.bs.carousel', e => {
            carregar(e.to);
            contador.textContent = `${e.to + 1} / ${a.fotos}`;
        });
        return carrossel;
    }

    // Fecha os detalhes e leva à lista, com a categoria escolhida ('' mostra todas)
    function irParaLista(nome, categoria) {
        aposFechar = () => {
            listas[nome].filtrar({ busca: '', negocio: '', categoria });
            $('anuncios').scrollIntoView();
        };
        modal.hide();
    }

    // Início / (Anúncios de Mauricio) / Categoria / Anúncio
    function desenharTrilha(a) {
        const naPrincipal = LISTAS.principal.categorias.includes(a.categoria) && !listas.consultor;
        const nome = naPrincipal ? 'principal' : 'consultor';
        const pagina = naPrincipal ? './index.html' : './anuncios-mauricio.html';
        const passo = (texto, href, acao) => el('li', {}, el('a', {
            href, onclick: e => { if (acao && cliqueSimples(e)) { e.preventDefault(); acao(); } }
        }, texto));
        const naLista = categoria => listas[nome] && (() => irParaLista(nome, categoria));
        $('anuncioTrilha').replaceChildren(
            passo('Início', './index.html', $('inicio') && (() => {
                aposFechar = () => $('inicio').scrollIntoView();
                modal.hide();
            })),
            ...(naPrincipal ? [] : [passo('Anúncios de Mauricio', pagina, naLista(''))]),
            passo(CATEGORIAS[a.categoria], `${pagina}?categoria=${a.categoria}#anuncios`, naLista(a.categoria)),
            el('li', { 'aria-current': 'page' }, a.titulo)
        );
    }

    function desenharDetalhes(a) {
        const bloco = (titulo, ...conteudo) => el('section', { class: 'detalhe-bloco' }, el('h3', { class: 'h4 fw-bold' }, titulo), ...conteudo);
        const ficha = pares => el('dl', { class: 'ficha' }, pares.map(([nome, valor]) => el('div', {}, el('dt', {}, nome), el('dd', {}, valor))));
        const itens = lista => el('ul', { class: 'itens' }, lista.map(i => el('li', {}, icone('check'), el('span', {}, i))));

        // Sem ficha própria (carros), usa os campos do OLX: opcionais viram itens e os de sim ou não formam o histórico.
        const campos = a.ficha ? [] : a.caracteristicas;
        const simOuNao = campos.filter(([, valor]) => /^(Sim|Não)$/.test(valor));
        const opcionais = campos.find(([nome]) => nome === 'Opcionais')?.[1].split(', ') ?? [];
        const dados = a.ficha ?? campos.filter(c => c[0] !== 'Opcionais' && !simOuNao.includes(c));
        const carro = !a.ficha && a.categoria === 'veiculos';
        const tipo = a.imovel ? 'imóvel' : carro ? 'veículo' : 'item';

        desenharTrilha(a);
        $('anuncioCorpo').replaceChildren(el('article', { class: 'container detalhe' },
            el('header', { class: 'detalhe-titulo' },
                a.selo && el('span', { class: 'selo selo-estatico' }, a.selo),
                el('h2', { id: 'anuncioTitulo' }, a.titulo),
                el('p', {}, icone('local'), a.local)
            ),
            el('div', { class: 'detalhe-fotos' }, galeria(a)),
            el('div', { class: 'detalhe-lateral' }, el('div', { class: 'detalhe-preco' },
                precos(a),
                a.nota && el('p', {}, a.nota),
                el('a', { class: 'btn btn-whatsapp btn-lg', href: linkWhatsapp(mensagemAnuncio(a)), target: '_blank', rel: 'noopener' }, icone('whatsapp', 'me-2'), 'Perguntar no WhatsApp'),
                el('a', { class: 'btn btn-outline-dark', href: a.url, target: '_blank', rel: 'noopener' }, 'Ver no OLX', icone('externo', 'ms-2')),
                el('p', { class: 'small text-secondary' }, `Código ${a.id}, publicado em ${data(a.data)}`)
            )),
            el('div', { class: 'detalhe-texto' },
                dados.length > 0 && bloco('Características', ficha(dados)),
                bloco(`Sobre o ${tipo}`, ...a.texto.map(t => el('p', {}, t))),
                a.destaques.length > 0 && bloco(a.imovel ? 'O que o imóvel oferece' : carro ? 'Equipamentos' : 'O que está incluído', itens(a.destaques)),
                opcionais.length > 0 && bloco('Opcionais', itens(opcionais)),
                a.condicoes.length > 0 && bloco('Condições', el('ul', { class: 'condicoes' }, a.condicoes.map(c => el('li', {}, c)))),
                simOuNao.length > 0 && bloco('Histórico e documentação', ficha(simOuNao))
            )
        ));
        $('anuncioCorpo').scrollTop = 0;
    }

    // O endereço da página manda: cada anúncio aberto corresponde a #anuncio-<id>.
    function sincronizar() {
        const id = location.hash.startsWith(PREFIXO) ? location.hash.slice(PREFIXO.length) : null;
        const anuncio = id && anuncios.find(a => a.id === id);
        if (!anuncio) {
            atual = null;
            abertoPorClique = false;
            modal.hide();
            return;
        }
        if (atual?.id === anuncio.id) return;
        atual = anuncio;
        desenharDetalhes(anuncio);
        modal.show();
    }

    function abrir(id) {
        focoAnterior = document.activeElement;
        history.pushState(null, '', PREFIXO + id);
        abertoPorClique = true;
        sincronizar();
    }

    function prepararModal() {
        elModal.addEventListener('hidden.bs.modal', () => {
            $('anuncioCorpo').replaceChildren();
            if (atual) {
                // Fechado pelo botão ou Esc: devolve o endereço anterior.
                atual = null;
                if (abertoPorClique && !aposFechar) history.back();
                else history.replaceState(null, '', location.pathname + location.search);
                abertoPorClique = false;
            }
            focoAnterior?.focus({ preventScroll: true });
            focoAnterior = null;
            aposFechar?.();
            aposFechar = null;
        });
        // Navegação rápida entre voltar e avançar durante a animação do modal
        elModal.addEventListener('shown.bs.modal', () => { if (!atual) modal.hide(); });
        window.addEventListener('popstate', sincronizar);
        window.addEventListener('hashchange', sincronizar);
    }

    // ---------- mural ----------

    function desenharMural(mural) {
        const existe = id => anuncios.some(a => a.id === id);
        const botaoAnuncio = (id, texto) => el('button', { type: 'button', class: 'btn btn-link link-mural', onclick: () => abrir(id) }, texto, icone('seta', 'ms-2'));

        $('muralAvisos').append(...mural.avisos.map((aviso, i) => el('div', { class: 'col-md-6 col-lg-4', 'data-aos': 'fade-left', 'data-aos-delay': i * 100 },
            el('article', { class: 'aviso' },
                el('span', { class: 'selo selo-estatico' }, aviso.etiqueta),
                el('h3', { class: 'h5 fw-bold' }, aviso.titulo),
                el('p', {}, aviso.texto),
                existe(aviso.anuncio) && botaoAnuncio(aviso.anuncio, 'Ver anúncio')
            ))));

        $('muralServicos').append(...mural.servicos.map((servico, i) => el('div', { class: 'col-md-6 col-lg-4', 'data-aos': 'fade-right', 'data-aos-delay': (2 - i) * 100 },
            el('article', { class: 'servico h-100' },
                icone(servico.icone, 'icone-servico'),
                el('h4', { class: 'h5 fw-bold' }, servico.titulo),
                el('p', {}, servico.texto),
                servico.mensagem && el('a', { class: 'link-mural', href: linkWhatsapp(servico.mensagem + (existe(servico.anuncio) ? `\n${linkAnuncio(servico.anuncio)}` : '')), target: '_blank', rel: 'noopener' }, 'Pedir orçamento', icone('seta', 'ms-2')),
                servico.filtro && el('a', { class: 'link-mural', href: '#anuncios', onclick: () => listas.principal?.filtrar({ busca: '', negocio: '', categoria: servico.filtro }) }, 'Ver terrenos', icone('seta', 'ms-2'))
            ))));

        $('muralDuvidas').append(...mural.duvidas.map((duvida, i) => el('div', { class: 'accordion-item' },
            el('h4', { class: 'accordion-header' }, el('button', {
                class: 'accordion-button collapsed', type: 'button', 'data-bs-toggle': 'collapse',
                'data-bs-target': `#duvida${i}`, 'aria-expanded': 'false', 'aria-controls': `duvida${i}`
            }, duvida.pergunta)),
            el('div', { class: 'accordion-collapse collapse', id: `duvida${i}`, 'data-bs-parent': '#muralDuvidas' },
                el('div', { class: 'accordion-body' }, duvida.resposta))
        )));

        $('muralGaleria').append(...mural.galeria.filter(existe).map(id => {
            const a = anuncios.find(item => item.id === id);
            return el('button', { type: 'button', 'aria-label': `Ver anúncio: ${a.titulo}`, onclick: () => abrir(id) },
                el('img', { src: `${FOTOS}${id}/capa.webp`, alt: '', loading: 'lazy' }));
        }));
    }

    // ---------- início ----------

    const buscarJson = async caminho => {
        const resposta = await fetch(caminho, { cache: 'no-cache' }); // confere se há anúncios novos
        if (!resposta.ok) throw new Error(`${caminho}: ${resposta.status}`);
        return resposta.json();
    };

    async function iniciar() {
        let fonte;
        try {
            fonte = await buscarJson('./assets/data/anuncios.json');
        } catch (erro) {
            console.error(erro);
            for (const itens of document.querySelectorAll('[data-lista] [data-parte="itens"]')) {
                itens.replaceChildren(el('p', { class: 'lead' }, 'Não foi possível carregar os anúncios agora. Veja todos no ',
                    el('a', { href: 'https://www.olx.com.br/perfil/mauricio-b0568ff2' }, 'perfil do OLX'), '.'));
            }
            return;
        }
        anuncios = fonte.anuncios.map(a => ({
            ...a,
            indice: normalizar([
                a.id, a.titulo, a.local, a.area, a.nota, ...a.texto, ...a.destaques, ...a.condicoes,
                ...(a.ficha ?? a.caracteristicas).flat(), CATEGORIAS[a.categoria]
            ].join(' '))
        }));
        $('anunciosAtualizacao').textContent = `Atualizado em ${data(fonte.atualizadoEm)}`;
        for (const total of document.querySelectorAll('[data-total-anuncios]')) total.textContent = anuncios.length;
        let mural = null;
        if ($('mural')) {
            try {
                mural = await buscarJson('./assets/data/mural.json');
            } catch (erro) {
                console.error(erro);
                $('mural').hidden = true;
            }
        }
        for (const nome of Object.keys(LISTAS)) {
            if (document.querySelector(`[data-lista="${nome}"]`)) listas[nome] = criarLista(nome, mural?.destaques);
        }
        prepararModal();
        sincronizar();
        if (mural) desenharMural(mural);
        // Os anúncios mudam a altura da página: reposiciona links como /#contato
        const alvo = !location.hash.startsWith(PREFIXO) && location.hash.length > 1 && $(location.hash.slice(1));
        if (alvo) alvo.scrollIntoView({ behavior: 'instant' });
        if (typeof AOS === 'object') AOS.refresh();
    }

    // Fecha o menu do celular ao escolher uma seção
    $('navbarNav')?.addEventListener('click', e => {
        if (e.target.closest('a')) bootstrap.Collapse.getInstance($('navbarNav'))?.hide();
    });

    prepararWhatsapp();
    iniciar();
})();
