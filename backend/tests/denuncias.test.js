import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { query } from '../src/db/pool.js';
import { resetDb, criarUsuarioLogado, tornarAdmin, EMAILS_TESTE } from './helpers/db.js';
import { publicarArtigo } from './helpers/artigos.js';

const app = createApp();
let autor; let denunciante; let admin; let artigo;
const denunciar = (agent, id, corpo = { tipo: 'plagio', motivo: 'Copiado de outro site.' }) =>
  agent.post(`/api/artigos/${id}/denuncias`).send(corpo);

beforeEach(async () => {
  await resetDb();
  autor = await criarUsuarioLogado(app, EMAILS_TESTE.autor);
  denunciante = await criarUsuarioLogado(app, EMAILS_TESTE.outro);
  admin = await criarUsuarioLogado(app, EMAILS_TESTE.terceiro);
  await tornarAdmin(admin.usuario.id);
  artigo = await publicarArtigo(autor.agent);
});

describe('POST /api/artigos/:id/denuncias', () => {
  it('cria denúncia pendente', async () => {
    const res = await denunciar(denunciante.agent, artigo.id);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: expect.any(Number), tipo: 'plagio', situacao: 'pendente' });
  });

  it('visitante recebe 401', async () => {
    expect((await denunciar(request(app), artigo.id)).status).toBe(401);
  });

  it('não pode denunciar a própria publicação', async () => {
    const res = await denunciar(autor.agent, artigo.id);
    expect(res.status).toBe(400);
    expect(res.body.erro).toBe('Você não pode denunciar a própria publicação');
  });

  it.each([
    [{ tipo: 'xyz', motivo: 'a' }, 'Escolha o tipo do problema'],
    [{ motivo: 'a' }, 'Escolha o tipo do problema'],
    [{ tipo: 'falso', motivo: '  ' }, 'Descreva o problema'],
    [{ tipo: 'falso', motivo: 'a'.repeat(501) }, 'Os detalhes devem ter no máximo 500 caracteres'],
  ])('valida %j', async (corpo, erro) => {
    const res = await denunciar(denunciante.agent, artigo.id, corpo);
    expect(res.status).toBe(400);
    expect(res.body.erro).toBe(erro);
  });

  it('não denuncia duas vezes o mesmo artigo (409); depois de cancelar, pode', async () => {
    const d = await denunciar(denunciante.agent, artigo.id);
    const dup = await denunciar(denunciante.agent, artigo.id);
    expect(dup.status).toBe(409);
    expect(dup.body.erro).toBe('Você já denunciou esta publicação');
    await denunciante.agent.delete(`/api/denuncias/${d.body.id}`);
    expect((await denunciar(denunciante.agent, artigo.id)).status).toBe(201);
  });

  it('artigo inexistente ou arquivado dá 404', async () => {
    expect((await denunciar(denunciante.agent, 99999)).status).toBe(404);
    await admin.agent.patch(`/api/admin/artigos/${artigo.id}/arquivar`);
    expect((await denunciar(denunciante.agent, artigo.id)).status).toBe(404);
  });
});

describe('minhas denúncias e cancelamento', () => {
  it('GET /api/denuncias/minhas lista as do usuário com o título do artigo', async () => {
    await denunciar(denunciante.agent, artigo.id);
    const res = await denunciante.agent.get('/api/denuncias/minhas');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([expect.objectContaining({
      tipo: 'plagio', situacao: 'pendente', artigo: { id: artigo.id, titulo: artigo.titulo },
    })]);
    expect((await autor.agent.get('/api/denuncias/minhas')).body).toEqual([]);
  });

  it('só o dono cancela (404 para os outros) e só se pendente (409)', async () => {
    const d = (await denunciar(denunciante.agent, artigo.id)).body;
    expect((await autor.agent.delete(`/api/denuncias/${d.id}`)).status).toBe(404);
    await admin.agent.patch(`/api/admin/denuncias/${d.id}`).send({ situacao: 'improcedente' });
    const res = await denunciante.agent.delete(`/api/denuncias/${d.id}`);
    expect(res.status).toBe(409);
    expect(res.body.erro).toBe('Só denúncias pendentes podem ser canceladas');
  });

  it('cancelar remove da lista do usuário e do painel', async () => {
    const d = (await denunciar(denunciante.agent, artigo.id)).body;
    expect((await denunciante.agent.delete(`/api/denuncias/${d.id}`)).status).toBe(204);
    expect((await denunciante.agent.get('/api/denuncias/minhas')).body).toEqual([]);
    expect((await admin.agent.get('/api/admin/denuncias')).body).toEqual([]);
  });
});

describe('painel do admin', () => {
  it('lista pendentes com artigo e denunciante', async () => {
    await denunciar(denunciante.agent, artigo.id);
    const res = await admin.agent.get('/api/admin/denuncias');
    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({
      tipo: 'plagio', situacao: 'pendente',
      artigo: { id: artigo.id, titulo: artigo.titulo },
      denunciante: { id: denunciante.usuario.id, nome: denunciante.usuario.nome },
    });
  });

  it('usuário comum recebe 403', async () => {
    expect((await denunciante.agent.get('/api/admin/denuncias')).status).toBe(403);
    expect((await denunciante.agent.patch('/api/admin/denuncias/1').send({ situacao: 'procedente' })).status).toBe(403);
  });

  it('procedente arquiva o artigo e fecha as outras denúncias pendentes dele', async () => {
    const terceiro = await criarUsuarioLogado(app, 'clara.vieira@ufam.edu.br');
    const d1 = (await denunciar(denunciante.agent, artigo.id)).body;
    const d2 = (await denunciar(terceiro.agent, artigo.id, { tipo: 'falso', motivo: 'Dados errados.' })).body;
    const res = await admin.agent.patch(`/api/admin/denuncias/${d1.id}`).send({ situacao: 'procedente' });
    expect(res.status).toBe(200);
    expect(res.body.situacao).toBe('procedente');
    expect((await request(app).get(`/api/artigos/${artigo.id}`)).status).toBe(404);
    const { rows } = await query('SELECT situacao, avaliado_por FROM denuncias WHERE id = $1', [d2.id]);
    expect(rows[0]).toEqual({ situacao: 'procedente', avaliado_por: admin.usuario.id });
    expect((await admin.agent.get('/api/admin/denuncias')).body).toEqual([]);
    expect((await admin.agent.get('/api/admin/denuncias?situacao=procedente')).body).toHaveLength(2);
  });

  it('improcedente mantém o artigo no ar', async () => {
    const d = (await denunciar(denunciante.agent, artigo.id)).body;
    await admin.agent.patch(`/api/admin/denuncias/${d.id}`).send({ situacao: 'improcedente' });
    expect((await request(app).get(`/api/artigos/${artigo.id}`)).status).toBe(200);
  });

  it('situação inválida dá 400; julgar duas vezes dá 409', async () => {
    const d = (await denunciar(denunciante.agent, artigo.id)).body;
    expect((await admin.agent.patch(`/api/admin/denuncias/${d.id}`).send({ situacao: 'pendente' })).status).toBe(400);
    await admin.agent.patch(`/api/admin/denuncias/${d.id}`).send({ situacao: 'improcedente' });
    const res = await admin.agent.patch(`/api/admin/denuncias/${d.id}`).send({ situacao: 'procedente' });
    expect(res.status).toBe(409);
    expect(res.body.erro).toBe('Denúncia já julgada');
  });

  it('denúncia inexistente dá 404', async () => {
    expect((await admin.agent.patch('/api/admin/denuncias/99999').send({ situacao: 'procedente' })).status).toBe(404);
  });
});
