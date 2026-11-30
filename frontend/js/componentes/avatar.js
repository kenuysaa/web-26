import { el } from '../dom.js';
import { iniciais } from '../utils/categorias.js';

export function criarAvatar(nome, foto, tamanho = 44) {
  const estilo = `width:${tamanho}px;height:${tamanho}px;font-size:${Math.round(tamanho * 0.36)}px`;
  return el('span', { class: 'avatar', style: estilo, 'aria-hidden': 'true' },
    foto ? el('img', { src: foto, alt: '' }) : iniciais(nome));
}
