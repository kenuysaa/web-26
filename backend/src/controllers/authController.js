import * as authService from '../services/authService.js';
import { COOKIE, VALIDADE_MS, assinarToken } from '../middlewares/auth.js';
import { AppError } from '../errors.js';

const opcoesCookie = { httpOnly: true, sameSite: 'lax', path: '/' };

function iniciarSessao(res, usuario) {
  res.cookie(COOKIE, assinarToken(usuario), { ...opcoesCookie, maxAge: VALIDADE_MS });
}

export async function verificarEmail(req, res) {
  res.json(await authService.verificarEmail(req.body?.email));
}

export async function cadastro(req, res) {
  const usuario = await authService.cadastrar(req.body ?? {});
  iniciarSessao(res, usuario);
  res.status(201).json({ usuario });
}

export async function login(req, res) {
  const usuario = await authService.autenticar(req.body ?? {});
  iniciarSessao(res, usuario);
  res.json({ usuario });
}

export async function me(req, res) {
  const usuario = req.usuario && (await authService.buscarUsuario(req.usuario.id));
  if (!usuario) throw new AppError(401, 'Faça login para continuar');
  res.json({ usuario });
}

export function logout(_req, res) {
  res.clearCookie(COOKIE, opcoesCookie);
  res.status(204).end();
}
