import * as solicitacoesService from '../services/solicitacoesService.js';

export async function criar(req, res) {
  res.status(201).json(await solicitacoesService.criar({ usuario: req.usuario, motivo: req.body?.motivo }));
}

export async function minha(req, res) {
  const s = await solicitacoesService.minha(req.usuario.id);
  if (!s) return res.status(204).end();
  res.json(s);
}

export async function cancelar(req, res) {
  res.json(await solicitacoesService.cancelar(req.usuario.id));
}

export async function listarAdmin(req, res) {
  res.json(await solicitacoesService.listarAdmin(req.query.situacao));
}

export async function decidir(req, res) {
  const { decisao, justificativa } = req.body ?? {};
  res.json(await solicitacoesService.decidir({ id: req.params.id, decisao, justificativa, adminId: req.usuario.id }));
}
