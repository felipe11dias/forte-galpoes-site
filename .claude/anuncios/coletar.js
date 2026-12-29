// Coleta os anúncios do perfil no OLX. Só leitura. Executar com javascript_tool, em duas etapas.

// ===== ETAPA 1: em https://www.olx.com.br/perfil/mauricio-b0568ff2 =====
// Ao terminar (window.__olx.etapa === 'fim'), guarde total e ids.
window.__olx = { etapa: 'lista', total: 0, ids: [], erros: [] };
(async () => {
    const o = window.__olx;
    const espera = ms => new Promise(r => setTimeout(r, ms));
    const links = () => [...document.querySelectorAll('a[href]')].filter(a => /-\d{10}(\?|$)/.test(a.href));
    const ids = () => [...new Set(links().map(a => a.href.match(/-(\d{10})(\?|$)/)[1]))];
    try {
        o.total = Number(JSON.parse(document.querySelector('#__NEXT_DATA__').textContent).props.pageProps.ads.total);
        let parado = 0;
        while (ids().length < o.total && parado < 10) {
            const antes = ids().length;
            scrollBy({ top: -900, behavior: 'instant' });
            await espera(400);
            links().pop()?.scrollIntoView({ block: 'center', behavior: 'instant' });
            await espera(1800);
            parado = ids().length > antes ? 0 : parado + 1;
        }
        o.ids = ids();
        o.etapa = 'fim';
    } catch (e) { o.erros.push(['geral', String(e)]); o.etapa = 'erro'; }
})();

// ===== ETAPA 2: em qualquer página de anúncio de https://ce.olx.com.br =====
// (em www os anúncios redirecionam para a página inicial). Preencha total e ids com a etapa 1.
window.__olx = { etapa: 'anuncios', total: 0, ids: [], anuncios: {}, erros: [] };
(async () => {
    const o = window.__olx;
    const espera = ms => new Promise(r => setTimeout(r, ms));
    const hash = s => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
    const texto = html => {
        const linhas = html.replace(/<br\s*\/?>/gi, '\n');
        return new DOMParser().parseFromString(linhas, 'text/html').documentElement.textContent
            .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n+/g, '\n').trim();
    };
    try {
        for (const id of o.ids) {
            const r = await fetch('/fortaleza-e-regiao/comercio-e-industria/x-' + id);
            if (r.status === 403 || r.status === 429) { o.erros.push([id, r.status]); break; }
            const dados = new DOMParser().parseFromString(await r.text(), 'text/html').querySelector('#initial-data');
            const a = dados && JSON.parse(dados.dataset.json).ad;
            if (!a) { o.erros.push([id, r.status]); continue; }
            const item = {
                id, titulo: a.subject.trim(), preco: a.priceValue || '', precoAnterior: a.oldPrice || '', categoria: a.categoryName,
                caracteristicas: (a.properties || []).map(p => [p.label, p.value]).filter(p => p[0] !== 'Categoria'),
                endereco: [a.location?.address, a.location?.neighbourhood, a.location?.municipality, a.location?.uf].filter(Boolean).join(', '),
                descricao: texto(a.body),
                fotosOlx: (a.images || []).map(i => (i.webpFormat || i.original || i.path || '').replace(/^.*?(\d+\/\d+)\.\w+$/, '$1')),
                data: a.listTime, url: a.friendlyUrl || ''
            };
            const { data, url, ...conteudo } = item;
            item.fotosHash = hash(item.fotosOlx.join());
            item.assinatura = hash(JSON.stringify(conteudo));
            o.anuncios[id] = item;
            await espera(1000);
        }
        o.etapa = 'fim';
    } catch (e) { o.erros.push(['geral', String(e)]); o.etapa = 'erro'; }
})();
// Resultado para o arquivo de coleta, quando etapa === 'fim':
window.__resumo = () => { const o = window.__olx; return { total: o.total, ids: o.ids, erros: o.erros, assinaturas: Object.fromEntries(Object.values(o.anuncios).map(a => [a.id, [a.assinatura, a.fotosHash]])) }; };
