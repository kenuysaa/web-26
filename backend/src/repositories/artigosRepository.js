import { query } from '../db/pool.js';

const SELECT_ITEM = `
  a.id, a.titulo, a.descricao, a.imagem_url, a.subtipo, a.publicado_em,
  (a.arquivado_em IS NOT NULL) AS arquivado,
  json_build_object('id', u.id, 'nome', u.nome) AS autor,
  json_build_object('id', c.id, 'nome', c.nome) AS categoria`;

const FROM = `
  FROM artigos a
  JOIN usuarios u ON u.id = a.autor_id
  JOIN categorias c ON c.id = a.categoria_id`;

// Visível = não excluído pelo autor e autor com conta ativa. Arquivados só entram quando pedido.
const VISIVEL = 'a.excluido_em IS NULL AND u.excluido_em IS NULL';

// Escapa curingas do LIKE para a busca ser literal (RF07).
function padraoBusca(termo) {
  return `%${termo.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export async function listar({
  busca, categoriaIds = [], desde = null, ordem, limite, offset, autorId = null, incluirArquivados = false,
}) {
  const filtros = [VISIVEL];
  const params = [];
  const p = (v) => { params.push(v); return `$${params.length}`; };
  if (!incluirArquivados) filtros.push('a.arquivado_em IS NULL');
  if (busca) filtros.push(`a.titulo ILIKE ${p(padraoBusca(busca))} ESCAPE '\\'`);
  if (categoriaIds.length) filtros.push(`a.categoria_id = ANY(${p(categoriaIds)}::int[])`);
  if (desde) filtros.push(`a.publicado_em >= ${p(desde)}`);
  if (autorId) filtros.push(`a.autor_id = ${p(autorId)}`);
  const where = `WHERE ${filtros.join(' AND ')}`;
  const direcao = ordem === 'antigos' ? 'ASC' : 'DESC';

  const total = (await query(
    `SELECT count(*)::int AS total FROM artigos a JOIN usuarios u ON u.id = a.autor_id ${where}`, params,
  )).rows[0].total;
  const paginacao = limite ? `LIMIT ${p(limite)} OFFSET ${p(offset ?? 0)}` : '';
  const { rows } = await query(
    `SELECT ${SELECT_ITEM} ${FROM} ${where}
     ORDER BY a.publicado_em ${direcao}, a.id ${direcao} ${paginacao}`,
    params,
  );
  return { itens: rows, total };
}

// Inclui arquivados (a visibilidade é decidida no service); nunca excluídos ou de autor excluído.
export async function buscarPorId(id) {
  const { rows } = await query(
    `SELECT ${SELECT_ITEM}, a.conteudo, a.atualizado_em, a.arquivado_em ${FROM} WHERE a.id = $1 AND ${VISIVEL}`,
    [id],
  );
  return rows[0] ?? null;
}

export async function criar({ titulo, descricao, conteudo, imagemUrl, subtipo, autorId, categoriaId }) {
  const { rows } = await query(
    `INSERT INTO artigos (titulo, descricao, conteudo, imagem_url, subtipo, autor_id, categoria_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [titulo, descricao, conteudo, imagemUrl, subtipo, autorId, categoriaId],
  );
  return rows[0].id;
}

export async function atualizar(id, { titulo, descricao, conteudo, imagemUrl, subtipo, categoriaId }) {
  await query(
    `UPDATE artigos SET titulo = $2, descricao = $3, conteudo = $4, imagem_url = COALESCE($5, imagem_url),
       subtipo = $6, categoria_id = $7, atualizado_em = now()
     WHERE id = $1`,
    [id, titulo, descricao, conteudo, imagemUrl, subtipo, categoriaId],
  );
}

export async function excluir(id) {
  await query('UPDATE artigos SET excluido_em = now() WHERE id = $1 AND excluido_em IS NULL', [id]);
}

// Arquivamento pela moderação (definitivo). Aceita um client de transação.
export async function arquivar(id, adminId, db = { query }) {
  await db.query(
    'UPDATE artigos SET arquivado_em = now(), arquivado_por = $2 WHERE id = $1 AND arquivado_em IS NULL',
    [id, adminId],
  );
}
