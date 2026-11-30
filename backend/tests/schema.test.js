import { beforeAll, it, expect } from 'vitest';
import { resetDb } from './helpers/db.js';
import { query } from '../src/db/pool.js';

beforeAll(resetDb);

it('cria as 4 categorias do RNF07', async () => {
  const { rows } = await query('SELECT nome FROM categorias ORDER BY id');
  expect(rows.map((r) => r.nome)).toEqual(['Curso', 'Pesquisa Científica', 'Eventos Científicos', 'Eventos Culturais']);
});

it('banco recusa e-mail fora da UFAM', async () => {
  await expect(
    query("INSERT INTO usuarios (nome,email_institucional,senha_hash,vinculo,curso) VALUES ('X','x@gmail.com','h','discente','C')"),
  ).rejects.toMatchObject({ code: '23514' }); // check_violation
});

it('e-mail único entre usuários ativos', async () => {
  await query("INSERT INTO usuarios (nome,email_institucional,senha_hash,vinculo,curso) VALUES ('A','maria.souza@ufam.edu.br','h','discente','C')");
  await expect(
    query("INSERT INTO usuarios (nome,email_institucional,senha_hash,vinculo,curso) VALUES ('B','maria.souza@ufam.edu.br','h','discente','C')"),
  ).rejects.toMatchObject({ code: '23505' }); // unique_violation
});

it('pg_trgm instalado', async () => {
  const { rows } = await query("SELECT 1 FROM pg_extension WHERE extname='pg_trgm'");
  expect(rows).toHaveLength(1);
});

it('usuário precisa existir no diretório (FK)', async () => {
  await expect(
    query("INSERT INTO usuarios (nome,email_institucional,senha_hash,vinculo,curso) VALUES ('Z','zz@ufam.edu.br','h','discente','C')"),
  ).rejects.toMatchObject({ code: '23503' });
});
