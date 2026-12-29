// Destaques, listas de anúncios, detalhes e mural da página inicial.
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
    if (!$('listaDestaques')) return;

    const elModal = $('modalAnuncio');
    const modal = new bootstrap.Modal(elModal);
    // A lista principal só tem galpões e terrenos; a do consultor tem tudo.
    const LISTAS = {
        principal: { categorias: ['galpoes', 'terrenos'], porPagina: 9, colunas: 'col-sm-6 col-lg-4' },
        consultor: { categorias: Object.keys(CATEGORIAS), porPagina: 12, colunas: 'col-6 col-md-4 col-xl-3', recentes: true }
    };
    const listas = {};
    let anuncios = [];
    let atual = null;
    let abertoPorClique = false;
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
    const mensagemAnuncio = a =>
        `Olá! Vi no site o anúncio "${a.titulo}" (código ${a.id}) e gostaria de mais informações. ${SITE}${PREFIXO}${a.id}`;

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

    function criarLista(nome) {
        const { categorias, porPagina, colunas, recentes } = LISTAS[nome];
        const raiz = document.querySelector(`[data-lista="${nome}"]`);
        const parte = p => raiz.querySelector(`[data-parte="${p}"]`);
        const filtro = { busca: '', negocio: '', categoria: '', limite: porPagina };
        const itens = anuncios.filter(a => categorias.includes(a.categoria));
        if (recentes) itens.sort((a, b) => b.data.localeCompare(a.data));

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
                        href: linkWhatsapp('Olá! Não encontrei no site o que procuro. Pode me ajudar?')
                    }, 'Perguntar no WhatsApp')
                ));
            }
            for (const botao of parte('categorias').children) {
                botao.setAttribute('aria-pressed', String(botao.dataset.categoria === filtro.categoria));
            }
        }

        function filtrar(mudanca) {
            Object.assign(filtro, { limite: porPagina }, mudanca);
            if (parte('busca').value !== filtro.busca) parte('busca').value = filtro.busca;
            parte('negocio').value = filtro.negocio;
            desenhar();
        }

        parte('categorias').append(...['', ...categorias].map(id => el('button', {
            type: 'button', class: 'categoria', 'data-categoria': id, onclick: () => filtrar({ categoria: id })
        }, id ? CATEGORIAS[id] : 'Todos', el('span', {}, String(itens.filter(a => !id || a.categoria === id).length)))));
        parte('busca').addEventListener('input', e => filtrar({ busca: e.target.value }));
        parte('negocio').addEventListener('change', e => filtrar({ negocio: e.target.value }));
        raiz.querySelector('form').addEventListener('submit', e => e.preventDefault());
        parte('mais').addEventListener('click', () => {
            const primeiroNovo = filtro.limite;
            filtro.limite += porPagina;
            desenhar();
            parte('itens').children[primeiroNovo]?.querySelector('a').focus({ preventScroll: true });
        });
        desenhar();
        return { filtrar };
    }

    // ---------- busca e destaques do início ----------

    function prepararInicio() {
        const buscar = mudanca => {
            listas.principal.filtrar({ busca: '', negocio: '', categoria: '', ...mudanca });
            $('anuncios').scrollIntoView();
        };
        $('buscaInicio').addEventListener('submit', e => {
            e.preventDefault();
            buscar({ busca: $('buscaTexto').value, negocio: $('buscaNegocio').value, categoria: $('buscaCategoria').value });
        });
        $('buscasRapidas').addEventListener('click', e => {
            const botao = e.target.closest('button');
            if (botao) buscar({ busca: botao.dataset.busca });
        });
    }

    // Completa com os galpões mais recentes se algum destaque sair do ar.
    function desenharDestaques(ids = []) {
        const galpoes = anuncios.filter(a => a.categoria === 'galpoes' && !a.selo);
        const escolhidos = ids.map(id => anuncios.find(a => a.id === id)).filter(Boolean);
        $('listaDestaques').replaceChildren(...[...new Set([...escolhidos, ...galpoes])].slice(0, 4)
            .map(a => card(a, 'col-sm-6 col-lg-3')));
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

    function desenharDetalhes(a) {
        const bloco = (titulo, ...conteudo) => el('section', { class: 'detalhe-bloco' }, el('h3', { class: 'h5 fw-bold' }, titulo), ...conteudo);
        $('anuncioCorpo').replaceChildren(el('div', { class: 'container py-3' }, el('div', { class: 'detalhe' },
            el('div', { class: 'detalhe-fotos' }, galeria(a)),
            el('div', { class: 'detalhe-descricao' }, bloco('Descrição', el('p', { class: 'descricao' }, a.descricao))),
            el('div', { class: 'detalhe-lateral' },
                a.selo && el('span', { class: 'selo selo-estatico' }, a.selo),
                el('h2', { class: 'h3 fw-bold', id: 'anuncioTitulo' }, a.titulo),
                el('p', { class: 'card-info' }, icone('local'), a.local),
                a.area && el('p', { class: 'card-info' }, icone('area'), a.area),
                el('div', { class: 'detalhe-preco' }, precos(a), a.nota && el('p', { class: 'mb-0 mt-2' }, a.nota)),
                el('div', { class: 'd-grid gap-2 my-4' },
                    el('a', { class: 'btn btn-whatsapp btn-lg', href: linkWhatsapp(mensagemAnuncio(a)), target: '_blank', rel: 'noopener' }, icone('whatsapp', 'me-2'), 'Perguntar no WhatsApp'),
                    el('a', { class: 'btn btn-outline-dark', href: a.url, target: '_blank', rel: 'noopener' }, 'Ver no OLX', icone('externo', 'ms-2'))
                ),
                bloco('Destaques', el('ul', { class: 'destaques' }, a.destaques.map(d => el('li', {}, icone('check'), d)))),
                a.caracteristicas.length > 0 && bloco('Características', el('dl', { class: 'caracteristicas' },
                    a.caracteristicas.map(([nome, valor]) => el('div', {}, el('dt', {}, nome), el('dd', {}, valor))))),
                el('p', { class: 'small text-secondary mb-0' }, `Publicado em ${data(a.data)}. Código ${a.id}.`)
            )
        )));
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

    async function compartilhar() {
        if (!atual) return;
        const url = `${location.origin}${location.pathname}${PREFIXO}${atual.id}`;
        const rotulo = $('anuncioCompartilhar').querySelector('span');
        try {
            if (navigator.share) {
                await navigator.share({ title: atual.titulo, url });
                return;
            }
            await navigator.clipboard.writeText(url);
            rotulo.textContent = 'Link copiado';
        } catch (erro) {
            if (erro.name === 'AbortError') return;
            rotulo.textContent = 'Não foi possível copiar';
        }
        setTimeout(() => { rotulo.textContent = 'Compartilhar'; }, 2500);
    }

    function prepararModal() {
        elModal.addEventListener('hidden.bs.modal', () => {
            $('anuncioCorpo').replaceChildren();
            if (atual) {
                // Fechado pelo botão ou Esc: devolve o endereço anterior.
                atual = null;
                if (abertoPorClique) history.back();
                else history.replaceState(null, '', location.pathname + location.search);
                abertoPorClique = false;
            }
            focoAnterior?.focus({ preventScroll: true });
            focoAnterior = null;
        });
        // Navegação rápida entre voltar e avançar durante a animação do modal
        elModal.addEventListener('shown.bs.modal', () => { if (!atual) modal.hide(); });
        $('anuncioCompartilhar').addEventListener('click', compartilhar);
        window.addEventListener('popstate', sincronizar);
        window.addEventListener('hashchange', sincronizar);
    }

    // ---------- mural ----------

    function desenharMural(mural) {
        const existe = id => anuncios.some(a => a.id === id);
        const botaoAnuncio = (id, texto) => el('button', { type: 'button', class: 'btn btn-link link-mural', onclick: () => abrir(id) }, texto, icone('seta', 'ms-2'));

        $('muralAvisos').append(...mural.avisos.map(aviso => el('div', { class: 'col-md-6 col-lg-4' },
            el('article', { class: 'aviso' },
                el('span', { class: 'selo selo-estatico' }, aviso.etiqueta),
                el('h3', { class: 'h5 fw-bold' }, aviso.titulo),
                el('p', {}, aviso.texto),
                existe(aviso.anuncio) && botaoAnuncio(aviso.anuncio, 'Ver anúncio')
            ))));

        $('muralServicos').append(...mural.servicos.map(servico => el('div', { class: 'col-md-6 col-lg-4' },
            el('article', { class: 'servico h-100' },
                icone(servico.icone, 'icone-servico'),
                el('h4', { class: 'h5 fw-bold' }, servico.titulo),
                el('p', {}, servico.texto),
                servico.mensagem && el('a', { class: 'link-mural', href: linkWhatsapp(servico.mensagem), target: '_blank', rel: 'noopener' }, 'Pedir orçamento', icone('seta', 'ms-2')),
                servico.filtro && el('a', { class: 'link-mural', href: '#anuncios', onclick: () => listas.principal.filtrar({ busca: '', negocio: '', categoria: servico.filtro }) }, 'Ver terrenos', icone('seta', 'ms-2'))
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
            document.querySelector('[data-lista="principal"]').replaceChildren(el('p', { class: 'lead' }, 'Não foi possível carregar os anúncios agora. Veja todos no ',
                el('a', { href: 'https://www.olx.com.br/perfil/mauricio-b0568ff2' }, 'perfil do OLX'), '.'));
            document.querySelector('[data-lista="consultor"]').hidden = true;
            return;
        }
        anuncios = fonte.anuncios.map(a => ({
            ...a,
            indice: normalizar([a.id, a.titulo, a.local, a.area, a.nota, ...a.destaques, a.descricao, CATEGORIAS[a.categoria]].join(' '))
        }));
        $('anunciosAtualizacao').textContent = `Atualizado em ${data(fonte.atualizadoEm)}`;
        for (const nome of Object.keys(LISTAS)) listas[nome] = criarLista(nome);
        prepararInicio();
        prepararModal();
        sincronizar();
        try {
            const mural = await buscarJson('./assets/data/mural.json');
            desenharDestaques(mural.destaques);
            desenharMural(mural);
        } catch (erro) {
            console.error(erro);
            desenharDestaques();
            $('mural').hidden = true;
        }
        // Os anúncios mudam a altura da página: reposiciona links como /#contato
        const alvo = !location.hash.startsWith(PREFIXO) && location.hash.length > 1 && $(location.hash.slice(1));
        if (alvo) alvo.scrollIntoView({ behavior: 'instant' });
        if (typeof AOS === 'object') AOS.refresh();
    }

    // Fecha o menu do celular ao escolher uma seção
    $('navbarNav')?.addEventListener('click', e => {
        if (e.target.closest('a')) bootstrap.Collapse.getInstance($('navbarNav'))?.hide();
    });

    iniciar();
})();
