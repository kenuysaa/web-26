// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { el } from './dom.js';

it('cria elemento com classe, atributos e texto', () => {
  const p = el('p', { class: 'a', 'data-x': '1', title: 't' }, 'x');
  expect(p.outerHTML).toBe('<p class="a" data-x="1" title="t">x</p>');
});

it('texto com HTML vira texto, nunca elemento', () => {
  const div = el('div', {}, '<img src=x onerror=alert(1)>');
  expect(div.querySelector('img')).toBeNull();
  expect(div.textContent).toBe('<img src=x onerror=alert(1)>');
});

it('onClick vira addEventListener', () => {
  const fn = vi.fn();
  el('button', { onClick: fn }).click();
  expect(fn).toHaveBeenCalledOnce();
});

it('ignora false/null, aceita true, números e arrays de filhos', () => {
  const b = el('button', { disabled: true, hidden: false, title: null }, [el('span', {}, 'a'), 'b'], null, false, 3);
  expect(b.outerHTML).toBe('<button disabled=""><span>a</span>b3</button>');
});
