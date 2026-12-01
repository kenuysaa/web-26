import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { resetDb, criarUsuarioLogado, tornarAdmin, EMAILS_TESTE, SENHA_TESTE } from './helpers/db.js';
import { query } from '../src/db/pool.js';

const app = createApp();
const verificar = (email) => request(app).post('/api/auth/verificar-email').send({ email });

beforeEach(resetDb);

describe('POST /api/auth/verificar-email', () => {
  it('e-mail do diretório devolve nome, vínculo e curso', async () => {
    const res = await verificar('maria.souza@ufam.edu.br');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ nome: 'Maria Souza', vinculo: 'discente', curso: expect.any(String) });
  });

  it('e-mail UFAM fora do diretório dá 404', async () => {
    const res = await verificar('ninguem@ufam.edu.br');
    expect(res.status).toBe(404);
    expect(res.body.erro).toBe('E-mail não consta no diretório da UFAM');
  });

  it('domínio de fora dá 400', async () => {
    expect((await verificar('a@gmail.com')).status).toBe(400);
  });

  it('e-mail com conta ativa dá 409', async () => {
    await criarUsuarioLogado(app, EMAILS_TESTE.autor);
    const res = await verificar(EMAILS_TESTE.autor);
    expect(res.status).toBe(409);
    expect(res.body.erro).toBe('Este e-mail já tem conta');
  });
});

describe('recadastro', () => {
  it('quem excluiu a própria conta pode se cadastrar de novo (conta nova)', async () => {
    const { usuario } = await criarUsuarioLogado(app, EMAILS_TESTE.autor);
    await query('UPDATE usuarios SET excluido_em = now() WHERE id = $1', [usuario.id]);
    expect((await verificar(EMAILS_TESTE.autor)).status).toBe(200);
    const res = await request(app).post('/api/auth/cadastro').send({ email: EMAILS_TESTE.autor, senha: SENHA_TESTE });
    expect(res.status).toBe(201);
    expect(res.body.usuario.id).not.toBe(usuario.id);
  });

  it('quem foi excluído por um admin não pode', async () => {
    const { usuario: admin } = await criarUsuarioLogado(app, EMAILS_TESTE.outro);
    await tornarAdmin(admin.id);
    const { usuario } = await criarUsuarioLogado(app, EMAILS_TESTE.autor);
    await query('UPDATE usuarios SET excluido_em = now(), excluido_por_admin_id = $1 WHERE id = $2', [admin.id, usuario.id]);
    const msg = 'Esta conta foi desativada por um administrador';
    const v = await verificar(EMAILS_TESTE.autor);
    expect(v.status).toBe(409);
    expect(v.body.erro).toBe(msg);
    const c = await request(app).post('/api/auth/cadastro').send({ email: EMAILS_TESTE.autor, senha: SENHA_TESTE });
    expect(c.status).toBe(409);
    expect(c.body.erro).toBe(msg);
  });
});

describe('conta excluída', () => {
  it('não consegue entrar', async () => {
    const { usuario } = await criarUsuarioLogado(app, EMAILS_TESTE.autor);
    await query('UPDATE usuarios SET excluido_em = now() WHERE id = $1', [usuario.id]);
    const res = await request(app).post('/api/auth/login').send({ email: EMAILS_TESTE.autor, senha: SENHA_TESTE });
    expect(res.status).toBe(401);
    expect(res.body.erro).toBe('E-mail ou senha inválidos');
  });

  it('cookie de uma conta excluída deixa de valer', async () => {
    const { agent, usuario } = await criarUsuarioLogado(app, EMAILS_TESTE.autor);
    await query('UPDATE usuarios SET excluido_em = now() WHERE id = $1', [usuario.id]);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
