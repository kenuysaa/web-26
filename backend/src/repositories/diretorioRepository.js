import { query } from '../db/pool.js';

// Consulta o diretório institucional simulado (faz o papel do sistema da UFAM).
export async function buscarPorEmail(email) {
  const { rows } = await query(
    'SELECT email, nome, vinculo, curso_setor FROM diretorio_ufam WHERE lower(email) = lower($1)',
    [email],
  );
  return rows[0] ?? null;
}
