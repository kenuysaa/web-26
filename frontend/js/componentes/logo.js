import { el } from '../dom.js';

// Logo ADA (protótipo): quadrado arredondado, "A" e onda dourada.
export function logo({ tamanho = 52, claro = false } = {}) {
  const fundo = claro ? '#F8F5EF' : '#13294B';
  const letra = claro ? '#13294B' : '#F8F5EF';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', tamanho);
  svg.setAttribute('height', tamanho);
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<rect width="40" height="40" rx="11" fill="${fundo}"/>`
    + `<path d="M11.5 30.5L20 9.5l8.5 21" fill="none" stroke="${letra}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`
    + '<path d="M12.5 24.2l2.5-2.4 2.5 2.4 2.5-2.4 2.5 2.4 2.5-2.4 2.5 2.4" fill="none" stroke="#E0A33A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<g fill="#E0A33A"><circle cx="16.25" cy="26.6" r="0.95"/><circle cx="20" cy="26.6" r="0.95"/><circle cx="23.75" cy="26.6" r="0.95"/></g>';
  return svg;
}

// Marca completa: logo + "ADA" + subtítulo, com link para o início.

export function marca({ claro = false } = {}) {
  return el('a', { href: 'index.html', class: 'marca', 'aria-label': 'ADA — página inicial' },
    logo({ claro }),
    el('span', { class: 'marca-texto' },
      el('strong', { class: 'marca-nome' }, 'ADA'),
      el('span', { class: 'marca-sub' }, 'Divulgação acadêmico-cultural · UFAM')));
}
