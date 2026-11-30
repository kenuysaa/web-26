import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { query } from '../src/db/pool.js';
import { resetDb, criarUsuarioLogado, tornarAdmin, EMAILS_TESTE } from './helpers/db.js';

const app = createApp();
const PNG = path.join(config.raiz, 'tests/fixtures/imagem.png');

let autor; let outro; let admin; let catId;

async function publicar(agent, campos = {}) {
  const req = agent.post('/api/artigos');
  const todos = { titulo: 'Original', descricao: 'Desc', conteudo: 'Texto', categoria_id: catId, ...campos };
  for (const [k, v] of Object.entries(todos)) req.field(k, String(v));
  const res = await req.attach('imagem', PNG);
  if (res.status !== 201) throw new Error(JSON.stringify(res.body));
  return res.body;
}

function editar(agent, id, campos = {}, imagem = null) {
  const req = agent.put(`/api/artigos/${id}`);
  const todos = { titulo: 'Editado', descricao: 'Nova desc', conteudo: 'Novo texto', categoria_id: catId, ...campos };
  for (const [k, v] of Object.entries(todos)) req.field(k, String(v));
  if (imagem) req.attach('imagem', imagem);
  return req;
}

beforeEach(async () => {
  await resetDb();
  fs.rmSync(config.uploadDir, { recursive: true, force: true });
  fs.mkdirSync(config.uploadDir, { recursive: true });
  catId = (await query("SELECT id FROM categorias WHERE nome='Pesquisa Científica'")).rows[0].id;
  autor = await criarUsuarioLogado(app, EMAILS_TESTE.autor);
  outro = await criarUsuarioLogado(app, EMAILS_TESTE.outro);
  admin = await criarUsuarioLogado(app, EMAILS_TESTE.terceiro);
  await tornarAdmin(admin.usuario.id);
});

describe('PUT /api/artigos/:id', () => {
  it('autor edita título, subtipo e conteúdo; imagem é mantida sem novo upload', async () => {
    const a = await publicar(autor.agent);
    const res = await editar(autor.agent, a.id, { subtipo: 'PIBIC' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: a.id, titulo: 'Editado', subtipo: 'PIBIC', imagem_url: a.imagem_url });
    expect(res.body.atualizado_em).toEqual(expect.any(String));
  });

  it('nova imagem substitui a anterior', async () => {
    const a = await publicar(autor.agent);
    const res = await editar(autor.agent, a.id, {}, PNG);
    expect(res.status).toBe(200);
    expect(res.body.imagem_url).not.toBe(a.imagem_url);
  });

  it('valida os campos como na criação', async () => {
    const a = await publicar(autor.agent);
    expect((await editar(autor.agent, a.id, { titulo: ' ' })).status).toBe(400);
  });

  it('outro usuário recebe 403; visitante 401', async () => {
    const a = await publicar(autor.agent);
    const res = await editar(outro.agent, a.id);
    expect(res.status).toBe(403);
    expect(res.body.erro).toBe('Só o autor pode editar esta publicação');
    expect((await editar(request(app), a.id)).status).toBe(401);
  });

  it('artigo inexistente dá 404', async () => {
    expect((await editar(autor.agent, 99999)).status).toBe(404);
  });
});

describe('DELETE /api/artigos/:id', () => {
  it('autor exclui; artigo some da listagem e da leitura', async () => {
    const a = await publicar(autor.agent);
    expect((await autor.agent.delete(`/api/artigos/${a.id}`)).status).toBe(204);
    expect((await request(app).get(`/api/artigos/${a.id}`)).status).toBe(404);
    expect((await request(app).get('/api/artigos')).body.total).toBe(0);
  });

  it('outro usuário (mesmo admin) recebe 403', async () => {
    const a = await publicar(autor.agent);
    expect((await outro.agent.delete(`/api/artigos/${a.id}`)).status).toBe(403);
    expect((await admin.agent.delete(`/api/artigos/${a.id}`)).status).toBe(403);
  });
});

describe('PATCH /api/admin/artigos/:id/arquivar', () => {
  it('admin arquiva; some do público, autor ainda lê', async () => {
    const a = await publicar(autor.agent);
    const res = await admin.agent.patch(`/api/admin/artigos/${a.id}/arquivar`);
    expect(res.status).toBe(200);
    expect((await request(app).get('/api/artigos')).body.total).toBe(0);
    expect((await request(app).get(`/api/artigos/${a.id}`)).status).toBe(404);
    expect((await outro.agent.get(`/api/artigos/${a.id}`)).status).toBe(404);
    const proprio = await autor.agent.get(`/api/artigos/${a.id}`);
    expect(proprio.status).toBe(200);
    expect(proprio.body.arquivado).toBe(true);
  });

  it('autor não edita artigo arquivado', async () => {
    const a = await publicar(autor.agent);
    await admin.agent.patch(`/api/admin/artigos/${a.id}/arquivar`);
    const res = await editar(autor.agent, a.id);
    expect(res.status).toBe(403);
    expect(res.body.erro).toBe('Publicação arquivada pela moderação não pode ser editada');
  });

  it('arquivar duas vezes dá 409', async () => {
    const a = await publicar(autor.agent);
    await admin.agent.patch(`/api/admin/artigos/${a.id}/arquivar`);
    const res = await admin.agent.patch(`/api/admin/artigos/${a.id}/arquivar`);
    expect(res.status).toBe(409);
    expect(res.body.erro).toBe('Publicação já arquivada');
  });

  it('usuário comum recebe 403; visitante 401', async () => {
    const a = await publicar(autor.agent);
    expect((await outro.agent.patch(`/api/admin/artigos/${a.id}/arquivar`)).status).toBe(403);
    expect((await request(app).patch(`/api/admin/artigos/${a.id}/arquivar`)).status).toBe(401);
  });

  it('artigo excluído não pode ser arquivado (404)', async () => {
    const a = await publicar(autor.agent);
    await autor.agent.delete(`/api/artigos/${a.id}`);
    expect((await admin.agent.patch(`/api/admin/artigos/${a.id}/arquivar`)).status).toBe(404);
  });
});

describe('autor com conta excluída', () => {
  it('seus artigos somem da listagem e da leitura', async () => {
    const a = await publicar(autor.agent);
    await query('UPDATE usuarios SET excluido_em = now() WHERE id = $1', [autor.usuario.id]);
    expect((await request(app).get('/api/artigos')).body.total).toBe(0);
    expect((await request(app).get(`/api/artigos/${a.id}`)).status).toBe(404);
  });
});
