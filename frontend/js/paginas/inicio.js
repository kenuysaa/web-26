// Página inicial: chips de categoria, busca por título, cards e paginação (RF05, RF07, RF08).
// Os filtros ficam na URL; mudar um filtro recarrega a página com a nova query.
import { api } from '../api.js';
import { el, trocar, $ } from '../dom.js';
import { obterUsuario } from '../sessao.js';
import { montarCabecalho } from '../componentes/cabecalho.js';
import { montarRodape } from '../componentes/rodape.js';
import { criarCard } from '../componentes/card.js';
import { criarPaginacao } from '../componentes/paginacao.js';
import { icone } from '../componentes/icones.js';
import { corDa } from '../utils/categorias.js';

const params = new URLSearchParams(location.search);
const filtros = {
  busca: params.get('busca') ?? '',
  categoria: Number(params.get('categoria')) || null,
  ordem: params.get('ordem') === 'antigos' ? 'antigos' : 'recentes',
  pagina: Math.max(1, Number(params.get('pagina')) || 1),
};

// Mudar busca, categoria ou ordem volta para a página 1.
function irPara(mudancas) {
  const novo = { ...filtros, pagina: 1, ...mudancas };
  const q = new URLSearchParams();
  if (novo.busca) q.set('busca', novo.busca);
  if (novo.categoria) q.set('categoria', novo.categoria);
  if (novo.ordem !== 'recentes') q.set('ordem', novo.ordem);
  if (novo.pagina > 1) q.set('pagina', novo.pagina);
  location.search = q.toString();
}

async function montarChips() {
  const categorias = await api.get('/api/categorias').catch(() => []);
  const chip = (id, nome, ponto) => el('button', { type: 'button', class: 'chip-cat', 'aria-pressed': String(filtros.categoria === id),
    onClick: () => irPara({ categoria: id }) }, ponto && el('span', { class: 'ponto', 'aria-hidden': 'true', style: `background:${ponto}` }), nome);
  trocar($('#chips'), chip(null, 'Todas'), categorias.map((c) => chip(c.id, c.nome, corDa(c.nome).chip)));
}

function montarBusca() {
  const campo = $('#busca-home');
  campo.value = filtros.busca;
  $('#form-busca').addEventListener('submit', (e) => {
    e.preventDefault();
    irPara({ busca: campo.value.trim() });
  });
  const ordem = $('#ordem');
  trocar(ordem, icone('ordem', 18), filtros.ordem === 'recentes' ? 'Mais recentes primeiro' : 'Mais antigas primeiro');
  ordem.addEventListener('click', () => irPara({ ordem: filtros.ordem === 'recentes' ? 'antigos' : 'recentes' }));
}

async function montarLista() {
  const alvo = $('#resultado');
  try {
    const dados = await api.get('/api/artigos', filtros);
    const n = dados.total;
    $('#contagem').textContent = `${n} ${n === 1 ? 'publicação' : 'publicações'}${filtros.busca ? ` para “${filtros.busca}”` : ''}`;
    if (dados.itens.length === 0) {
      trocar(alvo, el('div', { class: 'vazio' },
        el('strong', {}, 'Nenhuma publicação encontrada'),
        el('span', {}, 'Tente outro termo ou escolha outra categoria.'),
        el('a', { href: 'index.html', class: 'btn btn-ambar btn-pilula' }, 'Limpar filtros')));
      return;
    }
    trocar(alvo,
      el('div', { class: 'grade' }, dados.itens.map(criarCard)),
      criarPaginacao({ pagina: dados.pagina, totalPaginas: dados.totalPaginas, aoIr: (p) => irPara({ ...filtros, pagina: p }) }));
  } catch (e) {
    trocar(alvo, el('p', { class: 'erro', role: 'alert' }, e.mensagem ?? 'Erro ao carregar publicações'));
  }
}

montarCabecalho(await obterUsuario());
montarRodape();
montarBusca();
montarChips();
montarLista();
