import multer from 'multer';
import { AppError } from '../errors.js';

export const TIPOS_IMAGEM = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const MAX_IMAGEM = 5 * 1024 * 1024;

// Arquivo fica em memória; o service só grava em disco depois de validar tudo.
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGEM, files: 1, fields: 20 },
  fileFilter(_req, arquivo, cb) {
    if (TIPOS_IMAGEM[arquivo.mimetype]) return cb(null, true);
    cb(new AppError(400, 'A imagem deve ser jpg, png ou webp'));
  },
});
