import * as denunciasService from '../services/denunciasService.js';

export async function criar(req, res) {
  const { tipo, motivo } = req.body ?? {};
  res.status(201).json(await denunciasService.criar({ artigoId: req.params.id, usuario: req.usuario, tipo, motivo }));
}

export async function minhas(req, res) {
  res.json(await denunciasService.minhas(req.usuario.id));
}

export async function cancelar(req, res) {
  await denunciasService.cancelar({ id: req.params.id, usuarioId: req.usuario.id });
  res.status(204).end();
}

export async function listarAdmin(req, res) {
  res.json(await denunciasService.listarAdmin(req.query.situacao));
}

export async function julgar(req, res) {
  res.json(await denunciasService.julgar({ id: req.params.id, situacao: req.body?.situacao, adminId: req.usuario.id }));
}
