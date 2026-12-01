import { query } from '../db/pool.js';

export async function criar({ tipo, motivo, artigoId, denuncianteId }) {
  const { rows } = await query(
    `INSERT INTO denuncias (tipo, motivo, artigo_id, denunciante_id) VALUES ($1, $2, $3, $4)
     RETURNING id, tipo, motivo, situacao, criado_em`,
    [tipo, motivo, artigoId, denuncianteId],
  );
  return rows[0];
}

// Dentro de transação (db informado), trava a linha: dois julgamentos simultâneos não passam juntos.
export async function buscarPorId(id, db = null) {
  const { rows } = await (db ?? { query }).query(
    `SELECT id, artigo_id, denunciante_id, situacao FROM denuncias WHERE id = $1 AND excluido_em IS NULL${db ? ' FOR UPDATE' : ''}`,
    [id],
  );
  return rows[0] ?? null;
}

export async function listarDoUsuario(usuarioId) {
  const { rows } = await query(
    `SELECT d.id, d.tipo, d.motivo, d.situacao, d.criado_em,
            json_build_object('id', a.id, 'titulo', a.titulo) AS artigo
     FROM denuncias d JOIN artigos a ON a.id = d.artigo_id
     WHERE d.denunciante_id = $1 AND d.excluido_em IS NULL
     ORDER BY d.criado_em DESC, d.id DESC`,
    [usuarioId],
  );
  return rows;
}

export async function listar(situacao) {
  const { rows } = await query(
    `SELECT d.id, d.tipo, d.motivo, d.situacao, d.criado_em, d.avaliado_em,
            json_build_object('id', a.id, 'titulo', a.titulo) AS artigo,
            json_build_object('id', u.id, 'nome', u.nome) AS denunciante
     FROM denuncias d
     JOIN artigos a ON a.id = d.artigo_id
     JOIN usuarios u ON u.id = d.denunciante_id
     WHERE d.excluido_em IS NULL AND ($1::text IS NULL OR d.situacao = $1)
     ORDER BY d.criado_em ASC, d.id ASC`,
    [situacao],
  );
  return rows;
}

export async function cancelar(id) {
  await query('UPDATE denuncias SET excluido_em = now() WHERE id = $1', [id]);
}

// Julga uma denúncia; com `doArtigo`, fecha também as outras pendentes do mesmo artigo.
export async function julgar({ id, situacao, adminId, doArtigo = null }, db = { query }) {
  await db.query(
    `UPDATE denuncias SET situacao = $2, avaliado_por = $3, avaliado_em = now()
     WHERE excluido_em IS NULL AND (id = $1 OR ($4::int IS NOT NULL AND artigo_id = $4 AND situacao = 'pendente'))`,
    [id, situacao, adminId, doArtigo],
  );
}
