import * as artigosService from '../services/artigosService.js';

export async function listar(req, res) {
  res.json(await artigosService.listar(req.query));
}

export async function buscar(req, res) {
  res.json(await artigosService.buscar(req.params.id, req.usuario));
}

export async function criar(req, res) {
  const artigo = await artigosService.criar({ campos: req.body, arquivo: req.file, autorId: req.usuario.id });
  res.status(201).json(artigo);
}

export async function atualizar(req, res) {
  res.json(await artigosService.atualizar({
    id: req.params.id, campos: req.body, arquivo: req.file, usuario: req.usuario,
  }));
}

export async function excluir(req, res) {
  await artigosService.excluir({ id: req.params.id, usuario: req.usuario });
  res.status(204).end();
}

export async function arquivar(req, res) {
  res.json(await artigosService.arquivar({ id: req.params.id, adminId: req.usuario.id }));
}
