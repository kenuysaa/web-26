// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { api, ApiError } from './api.js';

afterEach(() => vi.unstubAllGlobals());

it('servidor fora do ar vira ApiError com status 0', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  await expect(api.get('/api/artigos')).rejects.toMatchObject({ status: 0, mensagem: 'Não foi possível conectar ao servidor' });
});

it('erro da API vira ApiError com a mensagem do servidor', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ erro: 'Publicação não encontrada' }), { status: 404 })));
  const erro = await api.get('/api/artigos/9').catch((e) => e);
  expect(erro).toBeInstanceOf(ApiError);
  expect(erro).toMatchObject({ status: 404, mensagem: 'Publicação não encontrada' });
});

it('204 devolve null; query string ignora vazios', async () => {
  const f = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', f);
  expect(await api.get('/api/x', { a: 1, b: '', c: null })).toBeNull();
  expect(f.mock.calls[0][0]).toBe('/api/x?a=1');
  expect(f.mock.calls[0][1]).toMatchObject({ credentials: 'include' });
});
