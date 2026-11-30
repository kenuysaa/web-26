import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { AppError } from '../errors.js';
import { buscarPorId } from '../repositories/usuariosRepository.js';

export const COOKIE = 'token';
export const VALIDADE_MS = 8 * 60 * 60 * 1000;

export function assinarToken(usuario) {
  return jwt.sign({ id: usuario.id, papel: usuario.papel }, config.jwtSecret, { expiresIn: '8h' });
}

// Lê o JWT do cookie, se houver, e confere no banco que a conta segue ativa.
// O papel é relido do banco: rebaixar/promover vale na hora. Token inválido = visitante.
export async function carregarUsuario(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return next();
  let id;
  try {
    ({ id } = jwt.verify(token, config.jwtSecret));
  } catch {
    return next();
  }
  try {
    const conta = await buscarPorId(id);
    if (conta) req.usuario = { id: conta.id, papel: conta.papel };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req, _res, next) {
  if (!req.usuario) return next(new AppError(401, 'Faça login para continuar'));
  next();
}

export function requireAdmin(req, _res, next) {
  if (!req.usuario) return next(new AppError(401, 'Faça login para continuar'));
  if (req.usuario.papel !== 'admin') return next(new AppError(403, 'Acesso restrito a administradores'));
  next();
}
