import * as categorias from '../repositories/categoriasRepository.js';

export async function listar(_req, res) {
  res.json(await categorias.listarAtivas());
}
