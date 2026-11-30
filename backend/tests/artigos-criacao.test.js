import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { query } from '../src/db/pool.js';
import { resetDb, criarUsuarioLogado } from './helpers/db.js';

const app = createApp();
const PNG = path.join(config.raiz, 'tests/fixtures/imagem.png');
const PDF = path.join(config.raiz, 'tests/fixtures/documento.pdf');

let agent;
let usuario;
let categoriaId;

const arquivosGravados = () => (fs.existsSync(config.uploadDir) ? fs.readdirSync(config.uploadDir) : []);

const CAMPOS = {
  titulo: 'Projeto de extensão em robótica',
  descricao: 'Oficinas de robótica para escolas públicas de Itacoatiara.',
  conteudo: 'Primeiro parágrafo.\n\nSegundo parágrafo.',
};

function publicar(campos = {}, { imagem = PNG, cliente = agent } = {}) {
  const req = cliente.post('/api/artigos');
  const todos = { ...CAMPOS, categoria_id: categoriaId, ...campos };
  for (const [k, v] of Object.entries(todos)) if (v !== undefined) req.field(k, String(v));
  if (imagem) req.attach('imagem', imagem);
  return req;
}

beforeEach(async () => {
  await resetDb();
  fs.rmSync(config.uploadDir, { recursive: true, force: true });
  fs.mkdirSync(config.uploadDir, { recursive: true });
  ({ agent, usuario } = await criarUsuarioLogado(app));
  categoriaId = (await query("SELECT id FROM categorias WHERE nome='Pesquisa Científica'")).rows[0].id;
});

describe('POST /api/artigos', () => {
  it('cria o artigo com imagem e autor do usuário logado', async () => {
    const res = await publicar();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      ...CAMPOS,
      id: expect.any(Number),
      autor: { id: usuario.id, nome: usuario.nome },
      categoria: { id: categoriaId, nome: 'Pesquisa Científica' },
    });
    expect(res.body.imagem_url).toMatch(/^\/uploads\/.+\.png$/);
    expect((await request(app).get(res.body.imagem_url)).status).toBe(200);
    const lista = await request(app).get('/api/artigos');
    expect(lista.body.itens[0].id).toBe(res.body.id);
  });

  it('autor vem do token, nunca do formulário', async () => {
    const res = await publicar({ autor_id: 999 });
    expect(res.status).toBe(201);
    expect(res.body.autor.id).toBe(usuario.id);
  });

  it('sem login responde 401 e não grava arquivo', async () => {
    const res = await publicar({}, { cliente: request(app) });
    expect(res.status).toBe(401);
    expect(arquivosGravados()).toEqual([]);
  });

  describe('validação (nada é gravado quando falha)', () => {
    it.each([
      ['sem título', { titulo: undefined }, 'Informe o título'],
      ['título só com espaços', { titulo: '   ' }, 'Informe o título'],
      ['título com 201 caracteres', { titulo: 'a'.repeat(201) }, 'O título deve ter no máximo 200 caracteres'],
      ['sem descrição', { descricao: undefined }, 'Informe a descrição'],
      ['descrição com 501 caracteres', { descricao: 'a'.repeat(501) }, 'A descrição deve ter no máximo 500 caracteres'],
      ['sem conteúdo', { conteudo: '  ' }, 'Informe o conteúdo'],
      ['sem categoria', { categoria_id: undefined }, 'Categoria inválida'],
      ['categoria inexistente', { categoria_id: 999 }, 'Categoria inválida'],
      ['categoria não numérica', { categoria_id: 'abc' }, 'Categoria inválida'],
    ])('%s → 400', async (_nome, campos, erro) => {
      const res = await publicar(campos);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ erro });
      expect(arquivosGravados()).toEqual([]);
    });

    it('sem imagem → 400', async () => {
      const res = await publicar({}, { imagem: null });
      expect(res.status).toBe(400);
      expect(res.body.erro).toMatch(/imagem/i);
    });

    it('PDF → 400', async () => {
      const res = await publicar({}, { imagem: PDF });
      expect(res.status).toBe(400);
      expect(res.body.erro).toMatch(/jpg, png ou webp/i);
      expect(arquivosGravados()).toEqual([]);
    });

    it('imagem maior que 5 MB → 413', async () => {
      const grande = Buffer.alloc(5 * 1024 * 1024 + 1);
      const req = agent.post('/api/artigos');
      for (const [k, v] of Object.entries({ ...CAMPOS, categoria_id: categoriaId })) req.field(k, String(v));
      const res = await req.attach('imagem', grande, { filename: 'grande.png', contentType: 'image/png' });
      expect(res.status).toBe(413);
      expect(res.body.erro).toMatch(/5 MB/);
      expect(arquivosGravados()).toEqual([]);
    });
  });
});
