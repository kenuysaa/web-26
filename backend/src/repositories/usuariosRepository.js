import { query } from '../db/pool.js';

const COLUNAS = `id, nome, email_institucional AS email, senha_hash, papel, vinculo, curso, foto_url, criado_em`;

// Só contas ativas.
export async function buscarPorEmail(email) {
  const { rows } = await query(
    `SELECT ${COLUNAS} FROM usuarios WHERE lower(email_institucional) = lower($1) AND excluido_em IS NULL`,
    [email],
  );
  return rows[0] ?? null;
}

export async function buscarPorId(id, db = { query }) {
  const { rows } = await db.query(`SELECT ${COLUNAS} FROM usuarios WHERE id = $1 AND excluido_em IS NULL`, [id]);
  return rows[0] ?? null;
}

// Conta mais recente com esse e-mail, ativa ou não (regra de recadastro).
export async function buscarUltimaPorEmail(email) {
  const { rows } = await query(
    `SELECT id, excluido_em, excluido_por_admin_id FROM usuarios
     WHERE lower(email_institucional) = lower($1) ORDER BY id DESC LIMIT 1`,
    [email],
  );
  return rows[0] ?? null;
}

export async function criar({ email, senhaHash, nome, vinculo, curso }) {
  const { rows } = await query(
    `INSERT INTO usuarios (nome, email_institucional, senha_hash, vinculo, curso)
     VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUNAS}`,
    [nome, email, senhaHash, vinculo, curso],
  );
  return rows[0];
}

export async function perfil(id) {
  const { rows } = await query(
    `SELECT id, nome, vinculo, curso, foto_url, papel, criado_em FROM usuarios
     WHERE id = $1 AND excluido_em IS NULL`,
    [id],
  );
  return rows[0] ?? null;
}

export async function atualizar(id, { curso, fotoUrl }) {
  await query(
    'UPDATE usuarios SET curso = COALESCE($2, curso), foto_url = COALESCE($3, foto_url) WHERE id = $1',
    [id, curso, fotoUrl],
  );
}

export async function excluir(id, adminId = null, db = { query }) {
  await db.query(
    'UPDATE usuarios SET excluido_em = now(), excluido_por_admin_id = $2 WHERE id = $1 AND excluido_em IS NULL',
    [id, adminId],
  );
}

export async function contarAdmins(db = { query }) {
  const { rows } = await db.query("SELECT count(*)::int AS n FROM usuarios WHERE papel = 'admin' AND excluido_em IS NULL");
  return rows[0].n;
}

function padraoBusca(termo) {
  return `%${termo.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export async function listarAdmins(busca) {
  const { rows } = await query(
    `SELECT u.id, u.nome, u.email_institucional AS email, u.curso, u.criado_em,
            (SELECT count(*)::int FROM artigos a
             WHERE a.autor_id = u.id AND a.excluido_em IS NULL AND a.arquivado_em IS NULL) AS publicacoes
     FROM usuarios u
     WHERE u.papel = 'admin' AND u.excluido_em IS NULL
       AND ($1::text IS NULL OR u.nome ILIKE $1 ESCAPE '\\' OR u.email_institucional ILIKE $1 ESCAPE '\\')
     ORDER BY u.nome`,
    [busca ? padraoBusca(busca) : null],
  );
  return rows;
}

export async function definirPapel(id, papel, db = { query }) {
  await db.query('UPDATE usuarios SET papel = $2 WHERE id = $1', [id, papel]);
}

// Trava as linhas dos administradores ativos até o fim da transação: operações que
// rebaixam ou excluem admins passam a acontecer uma de cada vez (nunca fica sem admin).
export async function travarAdmins(db) {
  await db.query("SELECT id FROM usuarios WHERE papel = 'admin' AND excluido_em IS NULL ORDER BY id FOR UPDATE");
}
