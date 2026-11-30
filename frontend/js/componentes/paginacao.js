import { el } from '../dom.js';

export function criarPaginacao({ pagina, totalPaginas, aoIr }) {
  if (totalPaginas <= 1) return null;
  const botoes = Array.from({ length: totalPaginas }, (_, i) => i + 1).map((n) =>
    el('button', { type: 'button', 'aria-current': n === pagina ? 'page' : null, onClick: () => aoIr(n) }, n));
  return el('nav', { class: 'paginacao', 'aria-label': 'Paginação' },
    el('button', { type: 'button', disabled: pagina <= 1, onClick: () => aoIr(pagina - 1) }, 'Anterior'),
    botoes,
    el('button', { type: 'button', disabled: pagina >= totalPaginas, onClick: () => aoIr(pagina + 1) }, 'Próxima'));
}
