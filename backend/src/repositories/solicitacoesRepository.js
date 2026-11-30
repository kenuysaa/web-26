import { query } from '../db/pool.js';

const COLUNAS = 'id, usuario_id, motivo, situacao, justificativa, criado_em, atualizado_em';

export async function criar({ usuarioId, motivo }) {
  const { rows } = await query(
    `INSERT INTO solicitacoes_admin (usuario_id, motivo) VALUES ($1, $2) RETURNING ${COLUNAS}`,
    [usuarioId, motivo],
  );
  return rows[0];
}

export async function maisRecente(usuarioId) {
  const { rows } = await query(
    `SELECT ${COLUNAS} FROM solicitacoes_admin WHERE usuario_id = $1 ORDER BY criado_em DESC, id DESC LIMIT 1`,
    [usuarioId],
  );
  return rows[0] ?? null;
}

export async function cancelarPendente(usuarioId) {
  const { rows } = await query(
    `UPDATE solicitacoes_admin SET situacao = 'cancelada', atualizado_em = now()
     WHERE usuario_id = $1 AND situacao = 'pendente' RETURNING ${COLUNAS}`,
    [usuarioId],
  );
  return rows[0] ?? null;
}

export async function listar(situacao) {
  const { rows } = await query(
    `SELECT s.id, s.motivo, s.situacao, s.justificativa, s.criado_em, s.atualizado_em,
            json_build_object('id', u.id, 'nome', u.nome, 'email', u.email_institucional,
              'vinculo', u.vinculo, 'curso', u.curso,
              'publicacoes', (SELECT count(*)::int FROM artigos a
                              WHERE a.autor_id = u.id AND a.excluido_em IS NULL AND a.arquivado_em IS NULL)) AS usuario
     FROM solicitacoes_admin s JOIN usuarios u ON u.id = s.usuario_id
     WHERE u.excluido_em IS NULL AND ($1::text IS NULL OR s.situacao = $1)
     ORDER BY s.criado_em ASC, s.id ASC`,
    [situacao],
  );
  return rows;
}

// Dentro de transação, trava a linha: aprovar e recusar ao mesmo tempo não passam juntos.
export async function buscarPorId(id, db) {
  const { rows } = await db.query(`SELECT ${COLUNAS} FROM solicitacoes_admin WHERE id = $1 FOR UPDATE`, [id]);
  return rows[0] ?? null;
}

export async function decidir({ id, decisao, justificativa, adminId }, db = { query }) {
  const { rows } = await db.query(
    `UPDATE solicitacoes_admin SET situacao = $2, justificativa = $3, avaliado_por = $4, atualizado_em = now()
     WHERE id = $1 RETURNING ${COLUNAS}`,
    [id, decisao, justificativa, adminId],
  );
  return rows[0];
}
