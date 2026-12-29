// Compara a coleta do OLX com o site e aplica as mudanças. Uso (na raiz do projeto):
//   node .claude/anuncios/atualizar.mjs comparar coleta.json
//   node .claude/anuncios/atualizar.mjs aplicar mudancas.json
//   node .claude/anuncios/atualizar.mjs conferir
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DADOS = path.join(RAIZ, 'assets/data/anuncios.json');
const MURAL = path.join(RAIZ, 'assets/data/mural.json');
const FOTOS = path.join(RAIZ, 'assets/img/anuncios');
const ESTADO = path.join(RAIZ, '.claude/anuncios/estado.json');
const ORDEM = ['galpoes', 'terrenos', 'predios', 'casas', 'veiculos', 'outros'];
const MAX_REMOCOES = 10;

const ler = (arquivo, padrao) => fs.existsSync(arquivo) ? JSON.parse(fs.readFileSync(arquivo, 'utf8')) : padrao;
const gravar = (arquivo, dados, espaco = 1) => fs.writeFileSync(arquivo, JSON.stringify(dados, null, espaco) + '\n');
const falhar = mensagem => { console.error('ERRO: ' + mensagem); process.exit(1); };
const [comando, entrada] = process.argv.slice(2);
const site = ler(DADOS);
const estado = ler(ESTADO, {});

function comparar() {
    const c = ler(entrada);
    if (c.erros.length) falhar('coleta com erros, nada foi comparado: ' + JSON.stringify(c.erros));
    if (!c.total || c.ids.length !== c.total) falhar(`coleta incompleta: ${c.ids.length} de ${c.total}`);
    if (c.ids.some(id => !c.assinaturas[id])) falhar('há anúncios sem leitura');
    const noSite = site.anuncios.map(a => a.id);
    const removidos = noSite.filter(id => !c.ids.includes(id));
    if (removidos.length > MAX_REMOCOES) falhar(`${removidos.length} remoções de uma vez; confirme com o usuário`);
    console.log(JSON.stringify({
        novos: c.ids.filter(id => !noSite.includes(id)),
        alterados: c.ids.filter(id => noSite.includes(id) && estado[id]?.[0] !== c.assinaturas[id][0])
            .map(id => ({ id, fotosMudaram: estado[id]?.[1] !== c.assinaturas[id][1] })),
        removidos
    }, null, 1));
}

async function baixar(caminho, destino) {
    const r = await fetch('https://img.olx.com.br/' + caminho);
    const b = Buffer.from(await r.arrayBuffer());
    if (!r.ok || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') throw new Error(`foto ${caminho}: ${r.status}`);
    fs.writeFileSync(destino, b);
}

async function aplicar() {
    const m = ler(entrada);
    const { salvar = [], remover = [] } = m;
    if (remover.length > MAX_REMOCOES) falhar('remoções demais');
    if ([...salvar.map(a => a.id), ...remover].some(id => !/^\d{10}$/.test(id))) falhar('id inválido');
    for (const { fotosOlx, assinatura, fotosHash, ...mudanca } of salvar) {
        const atual = site.anuncios.find(a => a.id === mudanca.id);
        const a = { precoAnterior: null, sobConsulta: false, nota: '', area: '', selo: '', texto: [], destaques: [], condicoes: [], caracteristicas: [], ...atual, ...mudanca };
        a.imovel = !['veiculos', 'outros'].includes(a.categoria);
        if (fotosOlx) {
            if (!fotosOlx.length || fotosOlx.some(f => !/^\d+\/\d+$/.test(f))) falhar(`fotos inválidas em ${a.id}`);
            const pasta = path.join(FOTOS, a.id), nova = pasta + '.novo';
            fs.rmSync(nova, { recursive: true, force: true });
            fs.mkdirSync(nova, { recursive: true });
            await baixar(`thumbs500x500/${fotosOlx[0]}.webp`, path.join(nova, 'capa.webp'));
            for (const [i, f] of fotosOlx.entries()) await baixar(`images/${f}.webp`, path.join(nova, `${String(i + 1).padStart(2, '0')}.webp`));
            fs.rmSync(pasta, { recursive: true, force: true });
            fs.renameSync(nova, pasta);
            a.fotos = fotosOlx.length;
        }
        if (atual) Object.assign(atual, a); else site.anuncios.push(a);
        if (assinatura) estado[a.id] = [assinatura, fotosHash];
    }
    for (const id of remover) {
        site.anuncios = site.anuncios.filter(a => a.id !== id);
        fs.rmSync(path.join(FOTOS, id), { recursive: true, force: true });
        delete estado[id];
    }
    site.anuncios.sort((a, b) => ORDEM.indexOf(a.categoria) - ORDEM.indexOf(b.categoria) || b.data.localeCompare(a.data));
    const hoje = new Date().toLocaleDateString('sv-SE');
    site.atualizadoEm = hoje;
    gravar(DADOS, site);
    gravar(ESTADO, estado, 0);
    const mapa = path.join(RAIZ, 'sitemap.xml');
    fs.writeFileSync(mapa, fs.readFileSync(mapa, 'utf8').replace(/<lastmod>.*?<\/lastmod>/g, `<lastmod>${hoje}</lastmod>`));
    conferir();
}

function conferir() {
    const erros = [];
    const ids = site.anuncios.map(a => a.id);
    if (new Set(ids).size !== ids.length) erros.push('ids repetidos');
    for (const a of site.anuncios) {
        const falta = ['titulo', 'categoria', 'local', 'descricao', 'data', 'url', 'fotos', 'olx'].filter(c => !a[c]);
        if (falta.length) erros.push(`${a.id}: falta ${falta}`);
        if (!a.texto?.length || !Array.isArray(a.destaques) || !Array.isArray(a.condicoes)) erros.push(`${a.id}: falta o texto tratado`);
        if (!a.ficha && a.categoria !== 'veiculos') erros.push(`${a.id}: falta a ficha`);
        const exibido = JSON.stringify([a.titulo, a.nota, a.texto, a.destaques, a.condicoes, a.ficha]);
        if (/whats|maur[ií]cio|@|9?8819-?7244|outras op/i.test(exibido)) erros.push(`${a.id}: contato ou propaganda no texto tratado`);
        if (!ORDEM.includes(a.categoria)) erros.push(`${a.id}: categoria ${a.categoria}`);
        if (!a.aluguel && !a.venda && !a.sobConsulta) erros.push(`${a.id}: sem preço`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(a.data)) erros.push(`${a.id}: data ${a.data}`);
        if (!/^https:\/\/([a-z]+\.)?olx\.com\.br\//.test(a.url)) erros.push(`${a.id}: url`);
        const pasta = path.join(FOTOS, a.id);
        const arquivos = fs.existsSync(pasta) ? fs.readdirSync(pasta).length : 0;
        if (arquivos !== a.fotos + 1) erros.push(`${a.id}: ${arquivos} arquivos para ${a.fotos} fotos`);
        if (!estado[a.id]) erros.push(`${a.id}: sem assinatura em estado.json`);
    }
    for (const pasta of fs.readdirSync(FOTOS)) if (!ids.includes(pasta)) erros.push(`pasta sem anúncio: ${pasta}`);
    const mural = ler(MURAL);
    for (const id of [...mural.galeria, ...mural.avisos.map(a => a.anuncio)]) if (!ids.includes(id)) console.log(`AVISO: mural cita o anúncio removido ${id}`);
    if (erros.length) falhar(erros.join('\n'));
    console.log(`OK: ${ids.length} anúncios, ${site.anuncios.reduce((s, a) => s + a.fotos, 0)} fotos`);
}

if (comando === 'comparar') comparar();
else if (comando === 'aplicar') await aplicar();
else if (comando === 'conferir') conferir();
else falhar('comando: comparar, aplicar ou conferir');
