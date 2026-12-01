import { el } from '../dom.js';
import { icone } from './icones.js';
import { corDa } from '../utils/categorias.js';
import { dataExtenso } from '../utils/data.js';

export function criarCard(artigo) {
  const cor = corDa(artigo.categoria.nome);
  return el('a', { href: `artigo.html?id=${artigo.id}`, class: 'card', style: `background:${cor.fundo}` },
    el('img', { src: artigo.imagem_url, alt: '', loading: 'lazy' }),
    el('span', { class: 'card-sombra', 'aria-hidden': 'true' }),
    el('span', { class: 'selo', style: `background:${cor.chip}` },
      artigo.categoria.nome, artigo.subtipo ? ` · ${artigo.subtipo}` : ''),
    el('span', { class: 'card-corpo' },
      artigo.arquivado && el('span', { class: 'selo-arquivado' }, 'Arquivado pela moderação'),
      el('strong', { class: 'card-titulo' }, artigo.titulo),
      el('span', { class: 'card-meta' },
        el('span', { style: 'display:flex;align-items:center;gap:8px' }, icone('calendario'), dataExtenso(artigo.publicado_em)),
        el('span', { class: 'sep', 'aria-hidden': 'true' }),
        el('span', { style: 'display:flex;align-items:center;gap:8px' }, icone('pessoa'), `Por ${artigo.autor.nome}`))));
}
