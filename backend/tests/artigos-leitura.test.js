import { beforeAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { resetDb } from './helpers/db.js';
import { pool, query } from '../src/db/pool.js';
import { seed } from '../src/db/seed.js';

const app = createApp();
const listar = (qs = '') => request(app).get(`/api/artigos${qs}`);
let idCurso;

beforeAll(async () => {
  await resetDb();
  await seed(pool);
  idCurso = (await query("SELECT id FROM categorias WHERE nome='Curso'")).rows[0].id;
});

describe('GET /api/categorias', () => {
  it('lista as 4 categorias na ordem do RNF07', async () => {
    const res = await request(app).get('/api/categorias');
    expect(res.status).toBe(200);
    expect(res.body.map((c) => c.nome)).toEqual(['Curso', 'Pesquisa Científica', 'Eventos Científicos', 'Eventos Culturais']);
    expect(res.body[0]).toEqual({ id: expect.any(Number), nome: 'Curso' });
  });
});

describe('GET /api/artigos', () => {
  it('primeira página tem 9 itens e metadados de paginação', async () => {
    const res = await listar();
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 12, pagina: 1, totalPaginas: 2 });
    expect(res.body.itens).toHaveLength(9);
    const item = res.body.itens[0];
    expect(item).toEqual({
      id: expect.any(Number), titulo: expect.any(String), descricao: expect.any(String),
      imagem_url: expect.any(String), publicado_em: expect.any(String), subtipo: null, arquivado: false,
      autor: { id: expect.any(Number), nome: expect.any(String) },
      categoria: { id: expect.any(Number), nome: expect.any(String) },
    });
    expect(item).not.toHaveProperty('conteudo');
  });

  it('segunda página tem os 3 restantes', async () => {
    expect((await listar('?pagina=2')).body.itens).toHaveLength(3);
  });

  it('ordena por mais recentes por padrão e por mais antigos sob pedido', async () => {
    const datas = (r) => r.body.itens.map((i) => Date.parse(i.publicado_em));
    const recentes = datas(await listar());
    const antigos = datas(await listar('?ordem=antigos'));
    expect(recentes).toEqual([...recentes].sort((a, b) => b - a));
    expect(antigos).toEqual([...antigos].sort((a, b) => a - b));
    expect(antigos[0]).toBeLessThan(recentes[0]);
  });

  it('filtra por categoria', async () => {
    const res = await listar(`?categoria=${idCurso}`);
    expect(res.body.total).toBe(3);
    expect(res.body.itens.every((i) => i.categoria.nome === 'Curso')).toBe(true);
  });

  it('busca por título é parcial e ignora maiúsculas', async () => {
    const res = await listar(`?busca=${encodeURIComponent('AMAZONAS')}`);
    expect(res.body.total).toBe(1);
    expect(res.body.itens[0].titulo).toBe('PIBIC estuda a qualidade da água do Rio Amazonas');
  });

  it('combina busca e categoria', async () => {
    const res = await listar(`?busca=icet&categoria=${idCurso}`);
    expect(res.body.itens.map((i) => i.titulo)).toEqual(['Engenharia de Software no ICET: o que esperar do curso']);
  });

  it.each(['%', '_', "'", '\\', 'xyz\u0000w'])('busca com caractere especial %j é literal', async (termo) => {
    const res = await listar(`?busca=${encodeURIComponent(termo)}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it('busca vazia ou só espaços não filtra', async () => {
    expect((await listar('?busca=%20%20')).body.total).toBe(12);
  });

  it.each([['0', 1], ['abc', 1], ['-3', 1], ['1.5', 1]])('pagina=%s vira %i', async (p, esperado) => {
    const res = await listar(`?pagina=${p}`);
    expect(res.status).toBe(200);
    expect(res.body.pagina).toBe(esperado);
    expect(res.body.itens).toHaveLength(9);
  });

  it('página além do total devolve lista vazia', async () => {
    const res = await listar('?pagina=99');
    expect(res.status).toBe(200);
    expect(res.body.itens).toEqual([]);
    expect(res.body.total).toBe(12);
  });

  it('categoria inexistente devolve vazio; inválida é ignorada', async () => {
    expect((await listar('?categoria=999')).body.total).toBe(0);
    expect((await listar('?categoria=abc')).body.total).toBe(12);
  });

  it('filtra por várias categorias', async () => {
    const ids = (await query("SELECT id FROM categorias WHERE nome IN ('Curso','Pesquisa Científica')")).rows.map((r) => r.id);
    const res = await listar(`?categorias=${ids.join(',')},abc`);
    expect(res.body.total).toBe(6);
  });

  it('filtra por período (último mês = 30 dias)', async () => {
    const res = await listar('?periodo=mes');
    expect(res.body.total).toBe(8);
    expect((await listar('?periodo=seis')).body.total).toBe(12);
  });

  it('filtra por autor', async () => {
    const maria = (await query("SELECT id FROM usuarios WHERE email_institucional='maria.souza@ufam.edu.br'")).rows[0].id;
    const res = await listar(`?autor=${maria}`);
    expect(res.body.total).toBe(6);
    expect(res.body.itens.every((i) => i.autor.id === maria)).toBe(true);
  });

  it('itens trazem subtipo e arquivado', async () => {
    const res = await listar('?busca=PIBIC');
    expect(res.body.itens[0]).toMatchObject({ subtipo: 'PIBIC', arquivado: false });
  });

  it('ordem desconhecida é tratada como recentes', async () => {
    const a = await listar('?ordem=xyz');
    const b = await listar();
    expect(a.body.itens.map((i) => i.id)).toEqual(b.body.itens.map((i) => i.id));
  });

  it('parâmetros repetidos não causam 500', async () => {
    expect((await listar('?pagina=1&pagina=2&busca=a&busca=b')).status).toBe(200);
  });
});

describe('GET /api/artigos/:id', () => {
  it('retorna o artigo completo com conteúdo', async () => {
    const { itens } = (await listar()).body;
    const res = await request(app).get(`/api/artigos/${itens[0].id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ...itens[0], conteudo: expect.any(String) });
  });

  it.each(['99999', 'abc', '1.5', '99999999999'])('id %s dá 404', async (id) => {
    const res = await request(app).get(`/api/artigos/${id}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ erro: 'Publicação não encontrada' });
  });

  it('artigo excluído some da listagem e da leitura', async () => {
    const { rows } = await query('SELECT id FROM artigos ORDER BY id LIMIT 1');
    const id = rows[0].id;
    await query('UPDATE artigos SET excluido_em = now() WHERE id = $1', [id]);
    try {
      expect((await listar()).body.total).toBe(11);
      expect((await request(app).get(`/api/artigos/${id}`)).status).toBe(404);
    } finally {
      await query('UPDATE artigos SET excluido_em = NULL WHERE id = $1', [id]);
    }
  });
});

describe('arquivos de upload', () => {
  it('arquivo inexistente em /uploads dá 404, não 500', async () => {
    expect((await request(app).get('/uploads/nao-existe.png')).status).toBe(404);
  });
});
