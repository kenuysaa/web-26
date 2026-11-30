import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { TIPOS_IMAGEM } from '../middlewares/upload.js';

// Grava a imagem (já validada pelo multer) em uploads/ com nome único.
export async function salvarImagem(arquivo) {
  const nome = `${randomUUID()}.${TIPOS_IMAGEM[arquivo.mimetype]}`;
  const destino = path.join(config.uploadDir, nome);
  await fs.mkdir(config.uploadDir, { recursive: true });
  await fs.writeFile(destino, arquivo.buffer);
  return { url: `/uploads/${nome}`, destino };
}

export async function removerArquivo(destino) {
  if (destino) await fs.unlink(destino).catch(() => {});
}
