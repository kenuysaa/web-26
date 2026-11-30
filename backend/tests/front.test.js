import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('front-end estático servido pelo Express', () => {
  it('GET / entrega o index.html', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).toMatch(/<title>/);
  });

  it('páginas abrem com ou sem .html', async () => {
    expect((await request(app).get('/entrar.html')).status).toBe(200);
    expect((await request(app).get('/entrar')).status).toBe(200);
  });

  it.each(['/js/api%2etest.js', '/js/utils/destino%2Etest.js', '/js/api.test%2ejs', '/JS/API.TEST.JS',
    '/package.json', '/js/utils/email.test.js', '/node_modules/vitest/package.json', '/vitest.config.js', '/nao-existe'])(
    '%s dá 404',
    async (caminho) => {
      expect((await request(app).get(caminho)).status).toBe(404);
    },
  );

  it('a API continua respondendo JSON', async () => {
    const res = await request(app).get('/api/rota-inexistente');
    expect(res.status).toBe(404);
    expect(res.body.erro).toEqual(expect.any(String));
  });
});

describe('URLs antigas (versão React) redirecionam', () => {
  it.each([
    ['/artigos/4?x=1', '/artigo.html?id=4&x=1'],
    ['/artigos/5/editar', '/publicar.html?editar=5'],
    ['/perfil/2', '/perfil.html?id=2'],
    ['/login?voltar=/admin.html', '/entrar.html?voltar=%2Fadmin.html'],
    ['/publicar', '/publicar.html'],
    ['/busca?categorias=1', '/busca.html?categorias=1'],
    ['/admin', '/admin.html'],
    ['/solicitar-admin', '/solicitar-admin.html'],
  ])('%s → %s', async (de, para) => {
    const res = await request(app).get(de);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(para);
  });
});
