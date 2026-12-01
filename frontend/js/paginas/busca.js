// Pesquisa avançada (RF07, RF08, RF12): título, várias categorias, período e ordem.
import { api } from '../api.js';
import { el, trocar, $ } from '../dom.js';
import { obterUsuario } from '../sessao.js';
import { montarCabecalho } from '../componentes/cabecalho.js';
import { montarRodape } from '../componentes/rodape.js';
import { ligarBotoesVoltar } from '../componentes/voltar.js';
import { criarPaginacao } from '../componentes/paginacao.js';
import { corDa } from '../utils/categorias.js';
import { dataExtenso } from '../utils/data.js';

const params = new URLSearchParams(location.search);
const filtros = {
  busca: params.get('busca') ?? '',
  categorias: (params.get('categorias') ?? '').split(',').map(Number).filter(Boolean),
  periodo: ['mes', 'seis'].includes(params.get('periodo')) ? params.get('periodo') : 'todos',
  ordem: params.get('ordem') === 'antigos' ? 'antigos' : 'recentes',
  pagina: Math.max(1, Number(params.get('pagina')) || 1),
};

function irPara(mudancas) {
  const novo = { ...filtros, pagina: 1, ...mudancas };
  const q = new URLSearchParams();
  if (novo.busca) q.set('busca', novo.busca);
  if (novo.categorias.length) q.set('categorias', novo.categorias.join(','));
  if (novo.periodo !== 'todos') q.set('periodo', novo.periodo);
  if (novo.ordem !== 'recentes') q.set('ordem', novo.ordem);
  if (novo.pagina > 1) q.set('pagina', novo.pagina);
  location.search = q.toString();
}

function ligarFormulario() {
  const campo = $('#busca');
  campo.value = filtros.busca;
  $('#form-busca').addEventListener('submit', (e) => { e.preventDefault(); irPara({ busca: campo.value.trim() }); });
  campo.addEventListener('change', () => { if (campo.value.trim() !== filtros.busca) irPara({ busca: campo.value.trim() }); });
  for (const nome of ['periodo', 'ordem']) {
    for (const radio of document.querySelectorAll(`input[name="${nome}"]`)) {
      radio.checked = radio.value === filtros[nome];
      radio.addEventListener('change', () => irPara({ [nome]: radio.value }));
    }
  }
  $('#limpar').addEventListener('click', () => irPara({ categorias: [], periodo: 'todos', ordem: 'recentes' }));
}

async function montarCategorias() {
  const categorias = await api.get('/api/categorias').catch(() => []);
  $('#f-categorias').append(...categorias.map((c) => {
    const caixa = el('input', { type: 'checkbox', checked: filtros.categorias.includes(c.id) });
    caixa.addEventListener('change', () => irPara({
      categorias: caixa.checked ? [...filtros.categorias, c.id] : filtros.categorias.filter((x) => x !== c.id),
    }));
    return el('label', { class: 'opcao' }, caixa,
      el('span', { class: 'ponto', 'aria-hidden': 'true', style: `background:${corDa(c.nome).chip}` }),
      el('span', { style: 'flex:1' }, c.nome));
  }));
}

function resultado(a) {
  const cor = corDa(a.categoria.nome);
  return el('a', { href: `artigo.html?id=${a.id}`, class: 'resultado' },
    el('span', { class: 'resultado-img', style: `background:${cor.fundo}` }, el('img', { src: a.imagem_url, alt: '', loading: 'lazy' })),
    el('span', { class: 'resultado-corpo' },
      el('span', { class: 'selo', style: `background:${cor.chip}` }, a.categoria.nome, a.subtipo ? ` · ${a.subtipo}` : ''),
      el('strong', {}, a.titulo),
      el('span', { class: 'desc' }, a.descricao),
      el('span', { class: 'meta' }, `${dataExtenso(a.publicado_em)} · Por ${a.autor.nome}`)));
}

async function montarResultados() {
  const lista = $('#lista');
  try {
    const dados = await api.get('/api/artigos', { ...filtros, categorias: filtros.categorias.join(',') });
    const n = dados.total;
    $('#contagem').textContent = `${n} ${n === 1 ? 'resultado' : 'resultados'}${filtros.busca ? ` para “${filtros.busca}”` : ''}`;
    if (n === 0) {
      trocar(lista, el('div', { class: 'vazio' },
        el('strong', {}, 'Nenhum resultado'),
        el('span', {}, 'Tente outro termo ou remova alguns filtros.'),
        el('button', { type: 'button', class: 'btn btn-ambar btn-pilula', onClick: () => irPara({ categorias: [], periodo: 'todos', ordem: 'recentes' }) }, 'Limpar filtros')));
      return;
    }
    trocar(lista, dados.itens.map(resultado),
      criarPaginacao({ pagina: dados.pagina, totalPaginas: dados.totalPaginas, aoIr: (p) => irPara({ ...filtros, pagina: p }) }));
  } catch (e) {
    $('#contagem').textContent = '';
    trocar(lista, el('p', { class: 'erro', role: 'alert' }, e.mensagem ?? 'Erro na pesquisa'));
  }
}

montarCabecalho(await obterUsuario());
montarRodape();
ligarBotoesVoltar();
ligarFormulario();
montarCategorias();
montarResultados();
