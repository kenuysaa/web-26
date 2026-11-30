import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(raiz, process.env.NODE_ENV === 'test' ? '.env.test' : '.env') });

export const config = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  uploadDir: path.resolve(raiz, process.env.UPLOAD_DIR || 'uploads'),
  raiz,
  frontendDir: path.resolve(raiz, '..', 'frontend'),
};

if (!config.databaseUrl || !config.jwtSecret) {
  throw new Error('Defina DATABASE_URL e JWT_SECRET no arquivo .env (veja .env.example)');
}
