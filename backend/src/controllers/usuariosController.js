import * as usuariosService from '../services/usuariosService.js';
import { logout } from './authController.js';

export async function perfil(req, res) {
  res.json(await usuariosService.perfil(req.params.id));
}

export async function artigos(req, res) {
  res.json(await usuariosService.artigosDe({ id: req.params.id, usuario: req.usuario }));
}

export async function atualizarMe(req, res) {
  const usuario = await usuariosService.atualizarMe({ usuario: req.usuario, curso: req.body?.curso, arquivo: req.file });
  res.json({ usuario });
}

export async function excluirMe(req, res) {
  await usuariosService.excluirMe(req.usuario);
  logout(req, res); // limpa o cookie e responde 204
}

export async function listarAdmins(req, res) {
  res.json(await usuariosService.listarAdmins(req.query.busca));
}

export async function rebaixar(req, res) {
  res.json(await usuariosService.rebaixar({ id: req.params.id, papel: req.body?.papel, adminId: req.usuario.id }));
}

export async function excluirAdmin(req, res) {
  await usuariosService.excluirAdmin({ id: req.params.id, adminId: req.usuario.id });
  res.status(204).end();
}
