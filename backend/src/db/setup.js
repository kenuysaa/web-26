// npm run db:setup — recria o banco (schema.sql) e carrega os dados de demonstração.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { pool } from './pool.js';
import { seed } from './seed.js';

const schema = fs.readFileSync(path.join(config.raiz, 'src/db/schema.sql'), 'utf8');

try {
  await pool.query(schema);
  const destino = path.join(config.uploadDir, 'seed');
  fs.mkdirSync(destino, { recursive: true });
  fs.cpSync(path.join(config.raiz, 'seed-assets'), destino, { recursive: true });
  await seed(pool);
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM artigos');
  console.log(`Banco pronto: ${rows[0].n} artigos de demonstração.`);
} catch (err) {
  console.error('Falha ao preparar o banco:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
