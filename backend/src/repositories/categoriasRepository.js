import { query } from '../db/pool.js';

export async function listarAtivas() {
  const { rows } = await query('SELECT id, nome FROM categorias WHERE excluido_em IS NULL ORDER BY id');
  return rows;
}

export async function existeAtiva(id) {
  const { rows } = await query('SELECT 1 FROM categorias WHERE id = $1 AND excluido_em IS NULL', [id]);
  return rows.length > 0;
}
