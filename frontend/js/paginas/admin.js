// Painel do administrador: denúncias (RF19), solicitações (RF21) e administradores (RF22).
import { api } from '../api.js';
import { el, trocar, $ } from '../dom.js';
import { exigirLogin } from '../sessao.js';
import { montarCabecalho } from '../componentes/cabecalho.js';
import { montarRodape } from '../componentes/rodape.js';
import { criarAvatar } from '../componentes/avatar.js';
import { confirmar } from '../componentes/modal.js';
import { TIPOS_DENUNCIA, VINCULOS } from '../utils/categorias.js';
import { dataExtenso } from '../utils/data.js';

const NOME_TIPO = Object.fromEntries(TIPOS_DENUNCIA.map((t) => [t.id, t.titulo]));
const SITUACAO = { pendente: 'Pendente', procedente: 'Procedente', improcedente: 'Improcedente', aprovada: 'Aprovada', recusada: 'Recusada', cancelada: 'Cancelada' };
const params = new URLSearchParams(location.search);
const aba = ['denuncias', 'solicitacoes', 'admins'].includes(params.get('aba')) ? params.get('aba') : 'denuncias';
const filtro = params.get('situacao') ?? 'pendente';

const usuario = await exigirLogin({ admin: true });
montarCabecalho(usuario);
montarRodape();
const painel = $('#painel');
const situacao = (v) => el('span', { class: `situacao situacao-${v}` }, SITUACAO[v] ?? v);

for (const a of document.querySelectorAll('.aba')) a.setAttribute('aria-selected', String(a.dataset.aba === aba));

async function atualizarContagem() {
  const [d, s] = await Promise.all([api.get('/api/admin/denuncias'), api.get('/api/admin/solicitacoes')]).catch(() => [[], []]);
  for (const [nome, n] of [['denuncias', d.length], ['solicitacoes', s.length]]) {
    const badge = $(`.aba[data-aba="${nome}"] .badge`);
    badge.textContent = n;
    badge.hidden = n === 0;
    badge.setAttribute('aria-label', `${n} pendentes`);
  }
}

function barra(n, singular, plural, opcoes) {
  const select = el('select', {}, opcoes.map(([v, r]) => el('option', { value: v, selected: v === filtro }, r)));
  select.addEventListener('change', () => { location.search = `aba=${aba}&situacao=${select.value}`; });
  return el('div', { class: 'barra-lista' },
    el('span', { class: 'contagem' }, `${n} ${n === 1 ? singular : plural}`),
    el('label', { class: 'filtro-situacao' }, el('span', { class: 'dica' }, 'Mostrar:'), select));
}

const recarregar = () => { montarAba(); atualizarContagem(); };

async function abaDenuncias() {
  const lista = await api.get('/api/admin/denuncias', { situacao: filtro });
  const julgar = (d, valor) => confirmar({
    titulo: valor === 'procedente' ? 'Denúncia procedente?' : 'Denúncia improcedente?',
    texto: valor === 'procedente'
      ? `O artigo “${d.artigo.titulo}” será arquivado (sai do ar; o autor ainda o vê no perfil). As outras denúncias pendentes dele também serão fechadas.`
      : `O artigo “${d.artigo.titulo}” continua publicado e a denúncia é arquivada.`,
    botao: valor === 'procedente' ? 'Procedente · arquivar artigo' : 'Marcar improcedente',
    perigo: valor === 'procedente',
    acao: async () => { await api.patch(`/api/admin/denuncias/${d.id}`, { situacao: valor }); recarregar(); },
  });
  return [
    barra(lista.length, 'denúncia', 'denúncias', [['pendente', 'Pendentes'], ['procedente', 'Procedentes'], ['improcedente', 'Improcedentes'], ['todas', 'Todas']]),
    lista.length === 0 && el('div', { class: 'vazio' }, el('strong', {}, 'Nenhuma denúncia'), el('span', {}, 'Nada para julgar com este filtro.')),
    lista.map((d) => el('article', { class: 'item-admin' },
      el('div', { class: 'item-admin-topo' },
        el('div', {},
          el('a', { href: `artigo.html?id=${d.artigo.id}` }, d.artigo.titulo),
          el('span', { class: 'meta' }, `${NOME_TIPO[d.tipo]} · por ${d.denunciante.nome} · ${dataExtenso(d.criado_em)}`)),
        situacao(d.situacao)),
      el('p', { class: 'citacao' }, `Motivo: ${d.motivo}`),
      d.situacao === 'pendente' && el('div', { class: 'acoes' },
        el('button', { type: 'button', class: 'btn btn-sec', onClick: () => julgar(d, 'improcedente') }, 'Improcedente'),
        el('button', { type: 'button', class: 'btn btn-perigo', onClick: () => julgar(d, 'procedente') }, 'Procedente · arquivar artigo')))),
  ];
}

async function abaSolicitacoes() {
  const lista = await api.get('/api/admin/solicitacoes', { situacao: filtro });
  const decidir = (s, decisao) => {
    const just = el('textarea', { rows: 3, maxlength: 500 });
    confirmar({
      titulo: decisao === 'aprovada' ? `Aprovar ${s.usuario.nome} como admin?` : `Recusar o pedido de ${s.usuario.nome}?`,
      texto: decisao === 'aprovada'
        ? 'A pessoa passa a ver o painel: julgar denúncias, arquivar artigos e gerenciar administradores.'
        : 'Explique o motivo. A pessoa vê a justificativa na página de solicitação.',
      botao: decisao === 'aprovada' ? 'Aprovar como admin' : 'Recusar pedido',
      perigo: decisao === 'recusada',
      extra: decisao === 'recusada' && el('label', { class: 'campo' }, 'Justificativa (enviada ao usuário)', just),
      acao: async () => {
        if (decisao === 'recusada' && !just.value.trim()) throw { mensagem: 'Informe a justificativa' };
        await api.patch(`/api/admin/solicitacoes/${s.id}`, { decisao, justificativa: just.value.trim() || undefined });
        recarregar();
      },
    });
  };
  return [
    barra(lista.length, 'solicitação', 'solicitações', [['pendente', 'Pendentes'], ['aprovada', 'Aprovadas'], ['recusada', 'Recusadas'], ['cancelada', 'Canceladas'], ['todas', 'Todas']]),
    lista.length === 0 && el('div', { class: 'vazio' }, el('strong', {}, 'Nenhuma solicitação'), el('span', {}, 'Ninguém pediu para ser administrador com este filtro.')),
    lista.map((s) => el('article', { class: 'item-admin' },
      el('div', { class: 'item-admin-topo' },
        el('div', { class: 'pessoa' }, criarAvatar(s.usuario.nome, null, 48),
          el('div', { style: 'display:flex;flex-direction:column;gap:2px' },
            el('a', { href: `perfil.html?id=${s.usuario.id}`, style: 'font-size:18px' }, s.usuario.nome),
            el('span', { class: 'meta' }, `${s.usuario.email} · ${VINCULOS[s.usuario.vinculo]} · ${s.usuario.curso} · ${s.usuario.publicacoes} publicações`))),
        situacao(s.situacao)),
      el('p', { class: 'citacao' }, `“${s.motivo}”`),
      el('span', { class: 'meta' }, `Pedido enviado em ${dataExtenso(s.criado_em)}${s.justificativa ? ` · Justificativa: ${s.justificativa}` : ''}`),
      s.situacao === 'pendente' && el('div', { class: 'acoes' },
        el('button', { type: 'button', class: 'btn btn-sec', onClick: () => decidir(s, 'recusada') }, 'Recusar'),
        el('button', { type: 'button', class: 'btn', onClick: () => decidir(s, 'aprovada') }, 'Aprovar como admin')))),
  ];
}

async function abaAdmins() {
  const corpo = el('tbody');
  const busca = el('input', { type: 'search', placeholder: 'Buscar por nome ou e-mail…', style: 'padding-left:20px;height:48px' });
  const agir = (u, acao) => confirmar({
    titulo: acao === 'rebaixar' ? `Rebaixar ${u.nome}?` : `Excluir a conta de ${u.nome}?`,
    texto: acao === 'rebaixar'
      ? 'A pessoa volta a ser usuária institucional e perde o acesso ao painel imediatamente.'
      : `A conta será desativada (exclusão lógica): a pessoa não consegue mais entrar e as ${u.publicacoes} publicações dela deixam de aparecer. O registro fica guardado para auditoria.`,
    botao: acao === 'rebaixar' ? 'Rebaixar para usuário' : 'Excluir conta',
    perigo: true,
    extra: el('label', { class: 'checagem' }, el('input', { type: 'checkbox', id: 'ciente' }),
      'Entendo que essa ação segue as diretrizes da UFAM e fica registrada no meu nome.'),
    acao: async () => {
      if (!document.getElementById('ciente').checked) throw { mensagem: 'Confirme que está ciente' };
      if (acao === 'rebaixar') await api.patch(`/api/admin/usuarios/${u.id}`, { papel: 'usuario' });
      else await api.del(`/api/admin/usuarios/${u.id}`);
      carregar();
    },
  });
  async function carregar() {
    const lista = await api.get('/api/admin/usuarios', { busca: busca.value }).catch(() => []);
    trocar(corpo, lista.length ? lista.map((u) => el('tr', {},
      el('td', {}, el('div', { class: 'pessoa' }, criarAvatar(u.nome, null, 36),
        el('div', { style: 'display:flex;flex-direction:column' },
          el('a', { href: `perfil.html?id=${u.id}`, style: 'font-weight:600;color:var(--marinho)' }, u.nome),
          el('span', { class: 'dica' }, u.email)))),
      el('td', {}, u.curso),
      el('td', {}, u.publicacoes),
      el('td', {}, dataExtenso(u.criado_em)),
      el('td', {}, u.id === usuario.id ? el('span', { class: 'voce' }, 'Você') : el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' },
        el('button', { type: 'button', class: 'btn btn-sec btn-pequeno', onClick: () => agir(u, 'rebaixar') }, 'Rebaixar'),
        el('button', { type: 'button', class: 'btn btn-perigo btn-pequeno', onClick: () => agir(u, 'excluir') }, 'Excluir conta')))))
      : el('tr', {}, el('td', { colspan: 5, class: 'dica' }, 'Nenhum administrador encontrado.')));
  }
  let espera;
  busca.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(carregar, 250); });
  await carregar();
  return [
    el('label', { class: 'busca-campo', style: 'max-width:520px' }, el('span', { class: 'sr-only' }, 'Buscar administrador por nome ou e-mail'), busca),
    el('div', { class: 'tabela-box' }, el('table', { class: 'tabela' },
      el('thead', {}, el('tr', {}, ['Administrador', 'Curso ou setor', 'Publicações', 'Cadastro', 'Ação'].map((t) => el('th', {}, t)))), corpo)),
    el('p', { class: 'dica' }, 'Para adicionar um administrador, aprove a solicitação da pessoa na aba “Solicitações de admin”.'),
  ];
}

async function montarAba() {
  try {
    const conteudo = await { denuncias: abaDenuncias, solicitacoes: abaSolicitacoes, admins: abaAdmins }[aba]();
    trocar(painel, conteudo);
  } catch (e) {
    trocar(painel, el('p', { class: 'erro', role: 'alert' }, e.mensagem ?? 'Erro ao carregar o painel'));
  }
}

montarAba();
atualizarContagem();
