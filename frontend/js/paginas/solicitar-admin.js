// Solicitar papel de administrador (RF10) e acompanhar/cancelar a solicitação (RF20).
import { api } from '../api.js';
import { el, trocar, $ } from '../dom.js';
import { exigirLogin, ehAdmin } from '../sessao.js';
import { montarCabecalho } from '../componentes/cabecalho.js';
import { montarRodape } from '../componentes/rodape.js';
import { ligarBotoesVoltar } from '../componentes/voltar.js';
import { mostrarErro } from '../componentes/erro.js';
import { VINCULOS } from '../utils/categorias.js';
import { dataExtenso } from '../utils/data.js';

const usuario = await exigirLogin();
montarCabecalho(usuario);
montarRodape();
ligarBotoesVoltar();
const principal = $('#principal');

function mostrarFormulario() {
  trocar(principal, $('#tpl-form').content.cloneNode(true));
  $('#d-nome').value = usuario.nome;
  $('#d-email').value = usuario.email;
  $('#d-vinculo').value = VINCULOS[usuario.vinculo] ?? usuario.vinculo;
  $('#d-curso').value = usuario.curso;
  const motivo = $('#motivo');
  motivo.addEventListener('input', () => { $('#n-motivo').textContent = `${motivo.value.length}/500`; });
  $('#form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const erro = $('#erro');
    if (!motivo.value.trim()) return mostrarErro(erro, 'Conte por que você quer ser administrador');
    if (!$('#aceito').checked) return mostrarErro(erro, 'Confirme que leu as diretrizes da UFAM');
    $('#enviar').disabled = true;
    try {
      mostrarStatus(await api.post('/api/solicitacoes', { motivo: motivo.value.trim() }));
    } catch (err) {
      mostrarErro(erro, err);
      $('#enviar').disabled = false;
    }
  });
}

function mostrarStatus(s) {
  const decidida = ['aprovada', 'recusada'].includes(s.situacao);
  const decisao = {
    aprovada: 'Aprovado: o Painel admin já aparece no seu menu.',
    recusada: `Recusado: ${s.justificativa ?? ''}`,
    pendente: 'Aprovado: o Painel admin aparece no seu menu. Recusado: você vê a justificativa aqui.',
  }[s.situacao];
  const erro = el('p', { class: 'erro', role: 'alert', hidden: true });
  trocar(principal,
    el('h2', { style: 'font-size:24px' }, s.situacao === 'pendente' ? 'Solicitação enviada' : 'Solicitação avaliada'),
    el('ol', { class: 'linha-tempo' },
      el('li', {}, el('span', { class: 'passo feito' }, '✓'), el('div', {}, el('strong', {}, 'Pedido enviado'), el('span', {}, dataExtenso(s.criado_em)))),
      el('li', {}, el('span', { class: `passo ${decidida ? 'feito' : 'atual'}` }, '2'),
        el('div', {}, el('strong', {}, 'Em análise por um administrador'), el('span', {}, `Situação atual: ${s.situacao}`))),
      el('li', {}, el('span', { class: `passo ${decidida ? 'atual' : ''}` }, '3'),
        el('div', {}, el('strong', {}, 'Decisão'), el('span', {}, decisao)))),
    el('strong', { style: 'font-size:15px' }, 'Seu motivo'),
    el('p', { class: 'citacao' }, `“${s.motivo}”`),
    erro,
    el('div', { class: 'acoes' },
      el('a', { href: 'index.html', class: 'btn btn-sec' }, 'Voltar às publicações'),
      s.situacao === 'pendente' && el('button', { type: 'button', class: 'btn btn-perigo', onClick: async () => {
        try { mostrarFormularioOuStatus(await api.del('/api/solicitacoes/minha')); } catch (err) { mostrarErro(erro, err); }
      } }, 'Cancelar solicitação'),
      s.situacao === 'aprovada' && el('a', { href: 'admin.html', class: 'btn' }, 'Abrir painel'),
      s.situacao === 'recusada' && el('button', { type: 'button', class: 'btn', onClick: mostrarFormulario }, 'Fazer novo pedido')));
}

function mostrarFormularioOuStatus(s) {
  if (s && s.situacao !== 'cancelada') return mostrarStatus(s);
  if (ehAdmin(usuario)) {
    return trocar(principal, el('div', { class: 'sucesso' }, el('span', {}, 'Você já é administrador.'),
      el('a', { href: 'admin.html', class: 'btn' }, 'Abrir painel')));
  }
  mostrarFormulario();
}

mostrarFormularioOuStatus(await api.get('/api/solicitacoes/minha').catch(() => null));
