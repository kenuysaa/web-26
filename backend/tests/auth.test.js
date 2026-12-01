import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { resetDb, criarUsuarioLogado } from './helpers/db.js';
import { query } from '../src/db/pool.js';

const app = createApp();
const ana = { email: 'ana.lima@ufam.edu.br', senha: 'senha12345' };

beforeEach(resetDb);

describe('cadastro', () => {
  it('com e-mail do diretório retorna 201, dados do diretório e cookie httpOnly', async () => {
    const res = await request(app).post('/api/auth/cadastro').send(ana);
    expect(res.status).toBe(201);
    expect(res.body.usuario).toEqual({
      id: expect.any(Number), nome: 'Ana Beatriz Lima', email: 'ana.lima@ufam.edu.br', papel: 'usuario',
      vinculo: 'discente', curso: 'Engenharia de Software', foto_url: null,
    });
    expect(res.headers['set-cookie'][0]).toMatch(/token=.*HttpOnly/i);
  });

  it('ignora o nome enviado no corpo', async () => {
    const res = await request(app).post('/api/auth/cadastro').send({ ...ana, nome: 'Outro Nome' });
    expect(res.body.usuario.nome).toBe('Ana Beatriz Lima');
  });

  it('grava a senha como hash bcrypt', async () => {
    await request(app).post('/api/auth/cadastro').send(ana);
    const { rows } = await query('SELECT senha_hash FROM usuarios');
    expect(rows[0].senha_hash).toMatch(/^\$2[aby]\$/);
  });

  it('normaliza e-mail com maiúsculas e espaços', async () => {
    const res = await request(app).post('/api/auth/cadastro').send({ ...ana, email: ' Ana.Lima@UFAM.edu.br ' });
    expect(res.status).toBe(201);
    expect(res.body.usuario.email).toBe('ana.lima@ufam.edu.br');
    expect((await request(app).post('/api/auth/login').send(ana)).status).toBe(200);
  });

  it.each(['a@gmail.com', 'a@fakeufam.edu.br', 'a@ufam.edu.br.com', 'ufam.edu.br', '', 'a\u0000@ufam.edu.br'])(
    'recusa e-mail fora da UFAM: %j',
    async (email) => {
      const res = await request(app).post('/api/auth/cadastro').send({ ...ana, email });
      expect(res.status).toBe(400);
      expect(res.body.erro).toMatch(/institucional/i);
    },
  );

  it('recusa senha curta', async () => {
    const res = await request(app).post('/api/auth/cadastro').send({ ...ana, senha: '1234567' });
    expect(res.status).toBe(400);
    expect(res.body.erro).toBe('A senha deve ter pelo menos 8 caracteres');
  });

  it('recusa e-mail que já tem conta com 409', async () => {
    await request(app).post('/api/auth/cadastro').send(ana);
    const res = await request(app).post('/api/auth/cadastro').send({ ...ana, email: 'ANA.LIMA@ufam.edu.br' });
    expect(res.status).toBe(409);
    expect(res.body.erro).toBe('Este e-mail já tem conta');
  });

  it('corpo sem campos não causa 500', async () => {
    expect((await request(app).post('/api/auth/cadastro').send({})).status).toBe(400);
  });
});

describe('login', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/cadastro').send(ana);
  });

  it('com credenciais corretas retorna usuário e cookie', async () => {
    const res = await request(app).post('/api/auth/login').send(ana);
    expect(res.status).toBe(200);
    expect(res.body.usuario.email).toBe(ana.email);
    expect(res.headers['set-cookie'][0]).toMatch(/token=/);
  });

  it('senha errada e e-mail inexistente dão a mesma resposta 401', async () => {
    const errada = await request(app).post('/api/auth/login').send({ email: ana.email, senha: 'outrasenha' });
    const inexistente = await request(app).post('/api/auth/login').send({ email: 'zz@ufam.edu.br', senha: 'outrasenha' });
    expect(errada.status).toBe(401);
    expect(inexistente.status).toBe(401);
    expect(errada.body).toEqual({ erro: 'E-mail ou senha inválidos' });
    expect(inexistente.body).toEqual({ erro: 'E-mail ou senha inválidos' });
  });
});

describe('sessão', () => {
  it('me com sessão retorna o usuário', async () => {
    const { agent, usuario } = await criarUsuarioLogado(app);
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.usuario).toEqual(usuario);
  });

  it('me sem cookie ou com cookie inválido retorna 401', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Cookie', 'token=lixo')).status).toBe(401);
  });

  it('logout encerra a sessão', async () => {
    const { agent } = await criarUsuarioLogado(app);
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});

describe('entradas malformadas nunca dão 500', () => {
  it('corpo JSON grande demais responde 413', async () => {
    const res = await request(app).post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ email: 'a@ufam.edu.br', senha: 'x'.repeat(200 * 1024) }));
    expect(res.status).toBe(413);
  });
});
