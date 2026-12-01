// Leitura completa (RF06) com as ações do autor (editar/excluir), do admin (arquivar) e denúncia (RF04).
import { api } from '../api.js';
import { el, trocar, $ } from '../dom.js';
import { obterUsuario, ehAdmin } from '../sessao.js';
import { montarCabecalho } from '../componentes/cabecalho.js';
import { montarRodape } from '../componentes/rodape.js';
import { ligarBotoesVoltar } from '../componentes/voltar.js';
import { criarCard } from '../componentes/card.js';
import { icone } from '../componentes/icones.js';
import { confirmar } from '../componentes/modal.js';
import { abrirDenuncia } from '../componentes/denuncia.js';
import { corDa } from '../utils/categorias.js';
import { dataHora } from '../utils/data.js';
import { renderConteudo } from '../utils/conteudo.js';
import { avisoArquivado } from '../utils/moderacao.js';

const id = new URLSearchParams(location.search).get('id') ?? '';
const usuario = await obterUsuario();
montarCabecalho(usuario);
montarRodape();
ligarBotoesVoltar();

function naoEncontrado(erro) {
  const nao = erro.status === 404 || !id;
  document.title = 'ADA · Publicação não encontrada';
  trocar($('#conteudo'), el('div', { class: 'vazio' },
    el('strong', {}, nao ? 'Publicação não encontrada' : 'Erro ao carregar'),
    el('span', {}, nao ? 'Ela pode ter sido removida ou arquivada pela moderação.' : erro.mensagem),
    el('a', { href: 'index.html', class: 'btn btn-pilula' }, 'Ver publicações')));
}

function botaoDenunciar(artigo, texto) {
  return el('button', { type: 'button', class: 'btn-denunciar', onClick: () => abrirDenuncia(artigo) }, icone('bandeira', 18), texto);
}

function render(artigo) {
  const cor = corDa(artigo.categoria.nome);
  const ehAutor = usuario?.id === artigo.autor.id;
  const podeDenunciar = usuario && !ehAutor && !artigo.arquivado;
  document.title = `ADA · ${artigo.titulo}`;

  const copiado = el('span', { class: 'copiado', role: 'status', hidden: true }, 'Link copiado');
  const copiar = async () => {
    await navigator.clipboard?.writeText(location.href).catch(() => {});
    copiado.hidden = false;
    setTimeout(() => { copiado.hidden = true; }, 2500);
  };

  const excluir = () => confirmar({
    titulo: 'Excluir esta publicação?',
    texto: 'Ela deixa de aparecer para todos, inclusive no seu perfil. Esta ação não pode ser desfeita.',
    botao: 'Excluir publicação', perigo: true,
    acao: async () => { await api.del(`/api/artigos/${artigo.id}`); location.replace(`perfil.html?id=${usuario.id}`); },
  });
  const arquivar = () => confirmar({
    titulo: 'Arquivar esta publicação?',
    texto: 'Ela sai do ar para os leitores; o autor continua vendo o conteúdo no perfil dele. O arquivamento é definitivo.',
    botao: 'Arquivar publicação', perigo: true,
    acao: async () => render(await api.patch(`/api/admin/artigos/${artigo.id}/arquivar`)),
  });

  trocar($('#conteudo'), el('article', {},
    el('div', { style: 'display:flex;flex-direction:column;gap:14px' },
      el('a', { href: `index.html?categoria=${artigo.categoria.id}`, class: 'leitura-cat', style: `background:${cor.chip}` },
        artigo.categoria.nome, artigo.subtipo ? ` · ${artigo.subtipo}` : ''),
      el('h1', {}, artigo.titulo)),
    artigo.arquivado && el('div', { class: 'faixa faixa-alerta', role: 'status' },
      el('div', {}, el('strong', {}, 'Arquivado pela moderação'), el('span', {}, avisoArquivado({ ehAutor })))),
    el('div', { class: 'leitura-barra' },
      el('span', {}, `Publicado em ${dataHora(artigo.publicado_em)} · Por `, el('a', { href: `perfil.html?id=${artigo.autor.id}` }, artigo.autor.nome)),
      el('div', { class: 'leitura-acoes' },
        el('button', { type: 'button', class: 'icone-btn', 'aria-label': 'Copiar link', onClick: copiar }, icone('link')),
        ehAutor && !artigo.arquivado && el('a', { href: `publicar.html?editar=${artigo.id}`, class: 'btn btn-contorno btn-pequeno' }, 'Editar'),
        ehAutor && el('button', { type: 'button', class: 'btn btn-sec btn-pequeno', onClick: excluir }, 'Excluir'),
        ehAdmin(usuario) && !ehAutor && !artigo.arquivado && el('button', { type: 'button', class: 'btn btn-sec btn-pequeno', onClick: arquivar }, 'Arquivar'),
        podeDenunciar && botaoDenunciar(artigo, 'Denunciar'))),
    copiado,
    el('figure', { style: 'margin:0' },
      el('div', { class: 'leitura-capa', style: `background:${cor.fundo}` }, el('img', { src: artigo.imagem_url, alt: '' }))),
    el('div', { class: 'leitura-texto' }, el('p', { class: 'lead' }, artigo.descricao), renderConteudo(artigo.conteudo)),
    !usuario && !artigo.arquivado && el('div', { class: 'faixa' },
      el('div', {}, el('strong', {}, 'Encontrou algo que viola as diretrizes da UFAM?'),
        el('span', {}, 'Entre com seu e-mail institucional para denunciar. Um administrador vai analisar.')),
      el('a', { href: `entrar.html?voltar=${encodeURIComponent(location.pathname + location.search)}`, class: 'btn btn-contorno' }, 'Entrar para denunciar')),
    podeDenunciar && el('div', { class: 'faixa' },
      el('div', {}, el('strong', {}, 'Encontrou algo que viola as diretrizes da UFAM?'),
        el('span', {}, 'Plágio, conteúdo ofensivo ou informação falsa podem ser denunciados. Um administrador vai analisar.')),
      botaoDenunciar(artigo, 'Denunciar publicação'))));
}

async function montarOutros(artigo) {
  const r = await api.get('/api/artigos', { categoria: artigo.categoria.id }).catch(() => null);
  const outros = (r?.itens ?? []).filter((a) => a.id !== artigo.id).slice(0, 2);
  if (!outros.length) return;
  trocar($('#outros'), outros.map(criarCard));
  $('#relacionados').hidden = false;
}

try {
  if (!/^\d+$/.test(id)) throw { status: 404 };
  const artigo = await api.get(`/api/artigos/${id}`);
  render(artigo);
  montarOutros(artigo);
} catch (e) {
  naoEncontrado(e);
}
