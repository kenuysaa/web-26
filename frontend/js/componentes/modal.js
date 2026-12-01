// Diálogo acessível: foco inicial, Esc fecha, clique fora fecha, devolve o foco ao fechar.
import { el, anexar } from '../dom.js';
import { icone } from './icones.js';
import { mostrarErro } from './erro.js';

export function abrirModal({ titulo, conteudo, rotulo, aoFechar } = {}) {
  const anterior = document.activeElement;
  const caixa = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': rotulo ?? titulo });
  const fundo = el('div', { class: 'modal-fundo' }, caixa);

  function fechar() {
    document.removeEventListener('keydown', tecla);
    document.body.style.overflow = '';
    fundo.remove();
    anterior?.focus?.();
    aoFechar?.();
  }
  function tecla(e) { if (e.key === 'Escape') fechar(); }

  // Troca o conteúdo do modal (ex.: formulário → mensagem de sucesso).
  function mostrar(novoTitulo, ...filhos) {
    caixa.replaceChildren(
      el('button', { type: 'button', class: 'modal-fechar', 'aria-label': 'Fechar', onClick: fechar }, icone('fechar')),
      novoTitulo && el('h2', {}, novoTitulo));
    anexar(caixa, filhos);
    caixa.querySelector('input, textarea, select, button:not(.modal-fechar)')?.focus();
  }

  fundo.addEventListener('mousedown', (e) => { if (e.target === fundo) fechar(); });
  document.addEventListener('keydown', tecla);
  document.body.style.overflow = 'hidden';
  document.body.append(fundo);
  mostrar(titulo, conteudo);
  return { fechar, mostrar, caixa };
}

// Confirmação simples com dois botões; `acao` pode lançar ApiError (mostrado no modal).
export function confirmar({ titulo, texto, botao, perigo = false, extra = null, acao }) {
  const erro = el('p', { class: 'erro', role: 'alert', hidden: true });
  const ok = el('button', { type: 'button', class: `btn${perigo ? ' btn-perigo' : ''}` }, botao);
  const modal = abrirModal({
    titulo,
    conteudo: [
      el('p', { style: 'margin:0;line-height:1.6' }, texto),
      extra,
      erro,
      el('div', { class: 'acoes' },
        el('button', { type: 'button', class: 'btn btn-sec', onClick: () => modal.fechar() }, 'Cancelar'), ok),
    ],
  });
  ok.addEventListener('click', async () => {
    erro.hidden = true;
    ok.disabled = true;
    try {
      await acao();
      modal.fechar();
    } catch (e) {
      mostrarErro(erro, e?.mensagem || e?.status ? e : (e?.message ?? 'Não foi possível concluir'));
      ok.disabled = false;
    }
  });
  return modal;
}
