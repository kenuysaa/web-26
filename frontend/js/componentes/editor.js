// Barra de formatação: insere a marcação simples (renderConteudo) em volta da seleção do <textarea>.
import { el } from '../dom.js';
import { icone } from './icones.js';

const ACOES = [
  { rotulo: 'Negrito', conteudo: () => 'B', antes: '**', depois: '**' },
  { rotulo: 'Itálico', conteudo: () => el('em', {}, 'I'), antes: '*', depois: '*' },
  { rotulo: 'Subtítulo', conteudo: () => 'H2', linha: '## ' },
  { rotulo: 'Citação', conteudo: () => '“', linha: '> ' },
  { rotulo: 'Lista', conteudo: () => icone('lista', 18), linha: '- ' },
];

export function criarEditorBarra(textarea) {
  function aplicar(acao) {
    const valor = textarea.value;
    const { selectionStart: ini, selectionEnd: fim } = textarea;
    let novo;
    let cursor;
    if (acao.linha) {
      const inicioLinha = valor.lastIndexOf('\n', ini - 1) + 1;
      const trecho = valor.slice(inicioLinha, fim).split('\n').map((l) => acao.linha + l).join('\n');
      novo = valor.slice(0, inicioLinha) + trecho + valor.slice(fim);
      cursor = inicioLinha + trecho.length;
    } else {
      const sel = valor.slice(ini, fim) || 'texto';
      novo = valor.slice(0, ini) + acao.antes + sel + acao.depois + valor.slice(fim);
      cursor = ini + acao.antes.length + sel.length + acao.depois.length;
    }
    textarea.value = novo;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.focus();
    textarea.setSelectionRange(cursor, cursor);
  }
  return el('div', { class: 'editor-barra', role: 'toolbar', 'aria-label': 'Formatação' },
    ACOES.map((a) => el('button', { type: 'button', 'aria-label': a.rotulo, title: a.rotulo, onClick: () => aplicar(a) }, a.conteudo())));
}
