// Modal de denúncia (RF04): tipo, detalhes, confirmação.
import { el } from '../dom.js';
import { api } from '../api.js';
import { abrirModal } from './modal.js';
import { mostrarErro as exibirErro } from './erro.js';
import { TIPOS_DENUNCIA } from '../utils/categorias.js';

export function abrirDenuncia(artigo) {
  const erro = el('p', { class: 'erro', role: 'alert', hidden: true });
  const detalhes = el('textarea', { rows: 4, maxlength: 500, placeholder: 'Explique o que está errado e, se puder, onde encontrar a fonte original.' });
  const contador = el('span', { class: 'contador' }, '0/500');
  detalhes.addEventListener('input', () => { contador.textContent = `${detalhes.value.length}/500`; });
  const confirmo = el('input', { type: 'checkbox' });
  const enviar = el('button', { class: 'btn btn-perigo' }, 'Enviar denúncia');

  const tipos = TIPOS_DENUNCIA.map((t) => el('label', { class: 'tipo' },
    el('input', { type: 'radio', name: 'tipo', value: t.id }),
    el('span', {}, el('strong', {}, t.titulo), el('span', {}, t.desc))));

  const form = el('form', { novalidate: true, style: 'display:flex;flex-direction:column;gap:16px' },
    el('fieldset', { class: 'tipos' }, el('legend', { class: 'campo', style: 'margin-bottom:8px' }, 'Qual é o problema?'), tipos),
    el('label', { class: 'campo' }, 'Detalhes', detalhes, contador),
    el('label', { class: 'checagem' }, confirmo, 'Confirmo que as informações são verdadeiras e estão de acordo com as diretrizes da UFAM.'),
    el('span', { class: 'dica' }, 'Seu nome não é mostrado ao autor. Só administradores veem quem fez a denúncia.'),
    erro,
    el('div', { class: 'acoes' },
      el('button', { type: 'button', class: 'btn btn-sec', onClick: () => modal.fechar() }, 'Cancelar'), enviar));

  const modal = abrirModal({ titulo: 'Denunciar publicação', conteudo: [
    el('p', { style: 'margin:0;color:var(--cinza)' }, `“${artigo.titulo}”`), form] });

  const mostrarErro = (msg) => { erro.textContent = msg; erro.hidden = false; };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const tipo = form.querySelector('input[name="tipo"]:checked')?.value;
    if (!tipo) return mostrarErro('Escolha o tipo do problema');
    if (!detalhes.value.trim()) return mostrarErro('Descreva o problema');
    if (!confirmo.checked) return mostrarErro('Confirme que as informações são verdadeiras');
    erro.hidden = true;
    enviar.disabled = true;
    enviar.textContent = 'Enviando…';
    try {
      await api.post(`/api/artigos/${artigo.id}/denuncias`, { tipo, motivo: detalhes.value.trim() });
      const nome = TIPOS_DENUNCIA.find((t) => t.id === tipo).titulo.toLowerCase();
      modal.mostrar('Denúncia enviada',
        el('p', { style: 'margin:0;line-height:1.6' }, 'Recebemos sua denúncia por ', el('strong', {}, nome),
          '. Ela entrou na fila do painel com a situação ', el('strong', {}, 'pendente'), ' e um administrador vai analisar.'),
        el('div', { class: 'acoes' },
          el('a', { href: 'perfil.html', class: 'btn btn-sec' }, 'Ver minhas denúncias'),
          el('button', { type: 'button', class: 'btn', onClick: () => modal.fechar() }, 'Fechar')));
    } catch (err) {
      exibirErro(erro, err.status ? err : 'Erro ao enviar a denúncia');
      enviar.disabled = false;
      enviar.textContent = 'Enviar denúncia';
    }
  });
  return modal;
}
