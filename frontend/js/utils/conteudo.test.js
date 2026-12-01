// @vitest-environment jsdom
import { it, expect } from 'vitest';
import { renderConteudo } from './conteudo.js';

const html = (texto) => {
  const div = document.createElement('div');
  div.append(renderConteudo(texto));
  return div.innerHTML;
};

it('devolve um DocumentFragment', () => {
  expect(renderConteudo('x')).toBeInstanceOf(DocumentFragment);
});

it('subtítulo', () => {
  expect(html('## Título')).toContain('<h2>Título</h2>');
});

it('negrito e itálico dentro do parágrafo', () => {
  expect(html('**forte** e *leve*')).toBe('<p><strong>forte</strong> e <em>leve</em></p>');
});

it('lista com itens seguidos', () => {
  expect(html('- a\n- b')).toContain('<ul><li>a</li><li>b</li></ul>');
});

it('citação', () => {
  expect(html('> cit')).toContain('<blockquote>cit</blockquote>');
});

it('parágrafos separados por linha em branco; quebras simples viram <br>', () => {
  expect(html('um\ndois\n\ntrês')).toBe('<p>um<br>dois</p><p>três</p>');
});

it('HTML no texto nunca vira elemento', () => {
  const div = document.createElement('div');
  div.append(renderConteudo('<script>alert(1)</script> **<img src=x onerror=alert(1)>**'));
  expect(div.querySelector('script, img')).toBeNull();
  expect(div.textContent).toContain('<script>alert(1)</script>');
});
