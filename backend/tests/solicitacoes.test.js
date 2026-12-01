import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { query } from '../src/db/pool.js';
import { resetDb, criarUsuarioLogado, tornarAdmin, EMAILS_TESTE } from './helpers/db.js';

const app = createApp();
let usuario; let admin;
const solicitar = (agent, motivo = 'Quero ajudar a moderar.') => agent.post('/api/solicitacoes').send({ motivo });

beforeEach(async () => {
  await resetDb();
  usuario = await criarUsuarioLogado(app, EMAILS_TESTE.autor);
  admin = await criarUsuarioLogado(app, EMAILS_TESTE.terceiro);
  await tornarAdmin(admin.usuario.id);
});

describe('usuário', () => {
  it('solicita (201 pendente) e vê a própria solicitação', async () => {
    const res = await solicitar(usuario.agent);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: expect.any(Number), situacao: 'pendente', motivo: 'Quero ajudar a moderar.' });
    const minha = await usuario.agent.get('/api/solicitacoes/minha');
    expect(minha.status).toBe(200);
    expect(minha.body).toMatchObject({ id: res.body.id, situacao: 'pendente', justificativa: null });
  });

  it('sem solicitação, /minha responde 204', async () => {
    expect((await usuario.agent.get('/api/solicitacoes/minha')).status).toBe(204);
  });

  it('visitante recebe 401', async () => {
    expect((await solicitar(request(app))).status).toBe(401);
  });

  it.each([['  '], ['a'.repeat(501)]])('motivo inválido %#', async (motivo) => {
    const res = await solicitar(usuario.agent, motivo);
    expect(res.status).toBe(400);
  });

  it('motivo vazio tem mensagem clara', async () => {
    expect((await solicitar(usuario.agent, '')).body.erro).toBe('Conte por que você quer ser administrador');
  });

  it('não pode ter duas pendentes (409); admin não solicita (409)', async () => {
    await solicitar(usuario.agent);
    const dup = await solicitar(usuario.agent);
    expect(dup.status).toBe(409);
    expect(dup.body.erro).toBe('Você já tem uma solicitação pendente');
    const adm = await solicitar(admin.agent);
    expect(adm.status).toBe(409);
    expect(adm.body.erro).toBe('Você já é administrador');
  });

  it('cancela a pendente e pode solicitar de novo', async () => {
    await solicitar(usuario.agent);
    const res = await usuario.agent.delete('/api/solicitacoes/minha');
    expect(res.status).toBe(200);
    expect(res.body.situacao).toBe('cancelada');
    expect((await solicitar(usuario.agent)).status).toBe(201);
  });

  it('cancelar sem pendente dá 404', async () => {
    const res = await usuario.agent.delete('/api/solicitacoes/minha');
    expect(res.status).toBe(404);
    expect(res.body.erro).toBe('Nenhuma solicitação pendente');
  });
});

describe('admin', () => {
  it('lista pendentes com dados do usuário', async () => {
    await solicitar(usuario.agent);
    const res = await admin.agent.get('/api/admin/solicitacoes');
    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({
      situacao: 'pendente',
      usuario: {
        id: usuario.usuario.id, nome: 'Autora Teste', email: EMAILS_TESTE.autor,
        vinculo: 'discente', curso: 'Engenharia de Software', publicacoes: 0,
      },
    });
  });

  it('usuário comum recebe 403', async () => {
    expect((await usuario.agent.get('/api/admin/solicitacoes')).status).toBe(403);
    expect((await usuario.agent.patch('/api/admin/solicitacoes/1').send({ decisao: 'aprovada' })).status).toBe(403);
  });

  it('aprovar torna o usuário admin na hora', async () => {
    const s = (await solicitar(usuario.agent)).body;
    const res = await admin.agent.patch(`/api/admin/solicitacoes/${s.id}`).send({ decisao: 'aprovada' });
    expect(res.status).toBe(200);
    expect(res.body.situacao).toBe('aprovada');
    expect((await usuario.agent.get('/api/admin/denuncias')).status).toBe(200);
    expect((await usuario.agent.get('/api/auth/me')).body.usuario.papel).toBe('admin');
  });

  it('recusar exige justificativa e a grava', async () => {
    const s = (await solicitar(usuario.agent)).body;
    const sem = await admin.agent.patch(`/api/admin/solicitacoes/${s.id}`).send({ decisao: 'recusada' });
    expect(sem.status).toBe(400);
    expect(sem.body.erro).toBe('Informe a justificativa da recusa');
    const res = await admin.agent.patch(`/api/admin/solicitacoes/${s.id}`)
      .send({ decisao: 'recusada', justificativa: 'Conta muito recente.' });
    expect(res.status).toBe(200);
    expect((await usuario.agent.get('/api/solicitacoes/minha')).body)
      .toMatchObject({ situacao: 'recusada', justificativa: 'Conta muito recente.' });
    const { rows } = await query('SELECT papel FROM usuarios WHERE id = $1', [usuario.usuario.id]);
    expect(rows[0].papel).toBe('usuario');
  });

  it('decisão inválida 400; avaliar duas vezes 409; inexistente 404', async () => {
    const s = (await solicitar(usuario.agent)).body;
    expect((await admin.agent.patch(`/api/admin/solicitacoes/${s.id}`).send({ decisao: 'talvez' })).status).toBe(400);
    await admin.agent.patch(`/api/admin/solicitacoes/${s.id}`).send({ decisao: 'aprovada' });
    const res = await admin.agent.patch(`/api/admin/solicitacoes/${s.id}`).send({ decisao: 'aprovada' });
    expect(res.status).toBe(409);
    expect(res.body.erro).toBe('Solicitação já avaliada');
    expect((await admin.agent.patch('/api/admin/solicitacoes/99999').send({ decisao: 'aprovada' })).status).toBe(404);
  });
});
