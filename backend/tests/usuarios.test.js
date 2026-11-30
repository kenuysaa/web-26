import path from 'node:path';
import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { query } from '../src/db/pool.js';
import { resetDb, criarUsuarioLogado, tornarAdmin, EMAILS_TESTE } from './helpers/db.js';
import { publicarArtigo } from './helpers/artigos.js';

const app = createApp();
const PNG = path.join(config.raiz, 'tests/fixtures/imagem.png');
let usuario; let admin; let outroAdmin;

beforeEach(async () => {
  await resetDb();
  usuario = await criarUsuarioLogado(app, EMAILS_TESTE.autor);
  admin = await criarUsuarioLogado(app, EMAILS_TESTE.terceiro);
  await tornarAdmin(admin.usuario.id);
});

async function segundoAdmin() {
  outroAdmin = await criarUsuarioLogado(app, EMAILS_TESTE.outro);
  await tornarAdmin(outroAdmin.usuario.id);
}

describe('perfil público', () => {
  it('GET /api/usuarios/:id', async () => {
    const res = await request(app).get(`/api/usuarios/${usuario.usuario.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: usuario.usuario.id, nome: 'Autora Teste', vinculo: 'discente', curso: 'Engenharia de Software',
      foto_url: null, papel: 'usuario', criado_em: expect.any(String),
    });
  });

  it('conta excluída ou inexistente dá 404', async () => {
    await query('UPDATE usuarios SET excluido_em = now() WHERE id = $1', [usuario.usuario.id]);
    const res = await request(app).get(`/api/usuarios/${usuario.usuario.id}`);
    expect(res.status).toBe(404);
    expect(res.body.erro).toBe('Usuário não encontrado');
    expect((await request(app).get('/api/usuarios/abc')).status).toBe(404);
  });

  it('artigos do usuário: arquivados só para o dono', async () => {
    const a1 = await publicarArtigo(usuario.agent, { titulo: 'Fica' });
    const a2 = await publicarArtigo(usuario.agent, { titulo: 'Arquivado' });
    await admin.agent.patch(`/api/admin/artigos/${a2.id}/arquivar`);
    const publico = await request(app).get(`/api/usuarios/${usuario.usuario.id}/artigos`);
    expect(publico.body.map((a) => a.id)).toEqual([a1.id]);
    const dono = await usuario.agent.get(`/api/usuarios/${usuario.usuario.id}/artigos`);
    expect(dono.body.map((a) => [a.id, a.arquivado])).toEqual([[a2.id, true], [a1.id, false]]);
  });
});

describe('PATCH /api/usuarios/me', () => {
  it('atualiza curso e foto', async () => {
    const res = await usuario.agent.patch('/api/usuarios/me').field('curso', 'Sistemas de Informação').attach('foto', PNG);
    expect(res.status).toBe(200);
    expect(res.body.usuario).toMatchObject({ curso: 'Sistemas de Informação', foto_url: expect.stringMatching(/^\/uploads\/.+\.png$/) });
    expect((await request(app).get(res.body.usuario.foto_url)).status).toBe(200);
  });

  it('curso vazio ou longo dá 400; nome não muda', async () => {
    expect((await usuario.agent.patch('/api/usuarios/me').field('curso', '  ')).status).toBe(400);
    expect((await usuario.agent.patch('/api/usuarios/me').field('curso', 'x'.repeat(121))).status).toBe(400);
    const res = await usuario.agent.patch('/api/usuarios/me').field('nome', 'Hacker').field('curso', 'Agronomia');
    expect(res.body.usuario.nome).toBe('Autora Teste');
  });

  it('visitante recebe 401', async () => {
    expect((await request(app).patch('/api/usuarios/me').field('curso', 'x')).status).toBe(401);
  });
});

describe('DELETE /api/usuarios/me', () => {
  it('exclui a conta, encerra a sessão e esconde os artigos', async () => {
    await publicarArtigo(usuario.agent);
    const res = await usuario.agent.delete('/api/usuarios/me');
    expect(res.status).toBe(204);
    expect((await usuario.agent.get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/artigos')).body.total).toBe(0);
  });

  it('o último admin não pode excluir a própria conta', async () => {
    const res = await admin.agent.delete('/api/usuarios/me');
    expect(res.status).toBe(409);
    expect(res.body.erro).toBe('Você é o último administrador');
  });
});

describe('administradores', () => {
  it('lista só admins ativos, com busca', async () => {
    await segundoAdmin();
    const res = await admin.agent.get('/api/admin/usuarios');
    expect(res.status).toBe(200);
    expect(res.body.map((u) => u.email).sort()).toEqual([EMAILS_TESTE.outro, EMAILS_TESTE.terceiro]);
    expect(res.body[0]).toEqual(expect.objectContaining({ publicacoes: 0, curso: expect.any(String) }));
    const busca = await admin.agent.get('/api/admin/usuarios?busca=outro');
    expect(busca.body.map((u) => u.email)).toEqual([EMAILS_TESTE.outro]);
    expect((await admin.agent.get('/api/admin/usuarios?busca=%25')).body).toEqual([]);
  });

  it('usuário comum recebe 403', async () => {
    expect((await usuario.agent.get('/api/admin/usuarios')).status).toBe(403);
    expect((await usuario.agent.delete(`/api/admin/usuarios/${admin.usuario.id}`)).status).toBe(403);
  });

  it('rebaixa outro admin; ele perde o acesso na hora', async () => {
    await segundoAdmin();
    const res = await admin.agent.patch(`/api/admin/usuarios/${outroAdmin.usuario.id}`).send({ papel: 'usuario' });
    expect(res.status).toBe(200);
    expect((await outroAdmin.agent.get('/api/admin/usuarios')).status).toBe(403);
  });

  it('papel inválido 400; alvo não admin 404; a si mesmo 409', async () => {
    await segundoAdmin();
    expect((await admin.agent.patch(`/api/admin/usuarios/${outroAdmin.usuario.id}`).send({ papel: 'admin' })).status).toBe(400);
    const naoAdmin = await admin.agent.patch(`/api/admin/usuarios/${usuario.usuario.id}`).send({ papel: 'usuario' });
    expect(naoAdmin.status).toBe(404);
    expect(naoAdmin.body.erro).toBe('Administrador não encontrado');
    const proprio = await admin.agent.patch(`/api/admin/usuarios/${admin.usuario.id}`).send({ papel: 'usuario' });
    expect(proprio.status).toBe(409);
    expect(proprio.body.erro).toBe('Você não pode alterar a própria conta aqui');
  });

  it('exclui conta de outro admin com registro de quem excluiu; ela não volta pelo cadastro', async () => {
    await segundoAdmin();
    expect((await admin.agent.delete(`/api/admin/usuarios/${outroAdmin.usuario.id}`)).status).toBe(204);
    const { rows } = await query('SELECT excluido_por_admin_id FROM usuarios WHERE id = $1', [outroAdmin.usuario.id]);
    expect(rows[0].excluido_por_admin_id).toBe(admin.usuario.id);
    expect((await request(app).post('/api/auth/verificar-email').send({ email: EMAILS_TESTE.outro })).status).toBe(409);
    expect((await admin.agent.delete(`/api/admin/usuarios/${usuario.usuario.id}`)).status).toBe(404);
    expect((await admin.agent.delete(`/api/admin/usuarios/${admin.usuario.id}`)).status).toBe(409);
  });
});
