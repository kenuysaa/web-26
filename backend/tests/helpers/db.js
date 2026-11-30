import fs from 'node:fs';
import path from 'node:path';
import { config } from '../../src/config.js';
import { query } from '../../src/db/pool.js';

const schema = fs.readFileSync(path.join(config.raiz, 'src/db/schema.sql'), 'utf8');

export async function resetDb() {
  await query(schema);
}

// E-mails presentes no diretório simulado (schema.sql) reservados para os testes.
export const SENHA_TESTE = 'senha12345';
export const EMAILS_TESTE = { autor: 'autor@ufam.edu.br', outro: 'outro@ufam.edu.br', terceiro: 'terceiro@ufam.edu.br' };

// Cadastra um usuário pela API (e-mail do diretório) e devolve um agent com o cookie de sessão.
export async function criarUsuarioLogado(app, email = EMAILS_TESTE.autor) {
  const { default: request } = await import('supertest');
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/cadastro').send({ email, senha: SENHA_TESTE });
  if (res.status !== 201) throw new Error(`cadastro falhou: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, usuario: res.body.usuario };
}

export async function tornarAdmin(id) {
  await query("UPDATE usuarios SET papel = 'admin' WHERE id = $1", [id]);
}
