import multer from 'multer';
import { AppError } from '../errors.js';

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) return res.status(err.status).json({ erro: err.message });
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ erro: 'A imagem deve ter no máximo 5 MB' });
    return res.status(400).json({ erro: 'Envio de arquivo inválido' });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido' });
  // 22021: texto com byte inválido para UTF-8 (ex.: caractere NUL) — erro do cliente, não do servidor.
  if (err.code === '22021') return res.status(400).json({ erro: 'O texto contém caracteres inválidos' });
  // express.static com fallthrough:false sinaliza arquivo ausente com status 404.
  if (err.status === 404 || err.statusCode === 404) return res.status(404).json({ erro: 'Arquivo não encontrado' });
  // Demais erros 4xx do Express/body-parser (corpo grande demais, charset inválido…).
  const status = err.status ?? err.statusCode;
  if (status >= 400 && status < 500) {
    return res.status(status).json({ erro: status === 413 ? 'Requisição grande demais' : 'Requisição inválida' });
  }
  console.error(err);
  res.status(500).json({ erro: 'Erro interno' });
}
