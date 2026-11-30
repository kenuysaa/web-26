import { it, expect } from 'vitest';
import { destinoSeguro } from './destino.js';

it('aceita caminhos internos', () => {
  expect(destinoSeguro('/publicar')).toBe('/publicar');
});

it.each([null, '', '//evil.com', 'https://evil.com', 'publicar', '/\\evil.com'])(
  'troca %j por /',
  (v) => {
    expect(destinoSeguro(v)).toBe('/');
  },
);

it('mantém caminho interno com query (voltar para a edição)', () => {
  expect(destinoSeguro('/publicar.html?editar=5')).toBe('/publicar.html?editar=5');
});

it.each(['/\t/evil.com', '/\n/evil.com', '/\r/evil.com', '\t//evil.com', 'javascript:alert(1)'])(
  'recusa truque de caractere invisível ou esquema: %j',
  (v) => {
    expect(destinoSeguro(v)).toBe('/');
  },
);

it('mantém o hash e a query de um caminho interno', () => {
  expect(destinoSeguro('/artigo.html?id=4#topo')).toBe('/artigo.html?id=4#topo');
});
