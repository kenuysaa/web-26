import { AppError } from '../errors.js';
import * as artigos from '../repositories/artigosRepository.js';
import * as categorias from '../repositories/categoriasRepository.js';
import * as denuncias from '../repositories/denunciasRepository.js';
import { transacao } from '../db/pool.js';
import { salvarImagem, removerArquivo } from '../utils/imagens.js';

export const POR_PAGINA = 9;
const MAX_INT = 2147483647;
const PERIODOS = { mes: 30, seis: 180 }; // dias

// Primeiro valor de um parâmetro (query string pode trazer arrays).
const primeiro = (v) => (Array.isArray(v) ? v[0] : v);

export function inteiroPositivo(valor) {
  const s = String(primeiro(valor) ?? '');
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= MAX_INT ? n : null;
}

// "1,3,abc" → [1, 3]; aceita também o parâmetro antigo `categoria`.
function listaDeIds(categorias, categoria) {
  const partes = String(primeiro(categorias) ?? '').split(',');
  const ids = partes.map(inteiroPositivo).filter(Boolean);
  const unica = inteiroPositivo(categoria);
  if (unica) ids.push(unica);
  return [...new Set(ids)];
}

export async function listar(params = {}) {
  const pagina = inteiroPositivo(params.pagina) ?? 1;
  const ordem = primeiro(params.ordem) === 'antigos' ? 'antigos' : 'recentes';
  // NUL não existe em texto do PostgreSQL; removido para a busca continuar literal.
  const busca = String(primeiro(params.busca) ?? '').replace(/\0/g, '').trim().slice(0, 200) || null;
  const dias = PERIODOS[primeiro(params.periodo)];
  const { itens, total } = await artigos.listar({
    busca,
    categoriaIds: listaDeIds(params.categorias, params.categoria),
    desde: dias ? new Date(Date.now() - dias * 86400000) : null,
    autorId: inteiroPositivo(params.autor),
    ordem,
    limite: POR_PAGINA,
    offset: (pagina - 1) * POR_PAGINA,
  });
  return { itens, total, pagina, totalPaginas: Math.max(1, Math.ceil(total / POR_PAGINA)) };
}

const NAO_ENCONTRADO = 'Publicação não encontrada';

// Arquivado só é visível para o próprio autor.
export async function buscar(idParam, usuario = null) {
  const id = inteiroPositivo(idParam);
  const artigo = id && (await artigos.buscarPorId(id));
  if (!artigo || (artigo.arquivado && artigo.autor.id !== usuario?.id)) throw new AppError(404, NAO_ENCONTRADO);
  return artigo;
}

const texto = (v) => String(v ?? '').trim();

// RF02 / RN02 — validação comum a criar e editar.
async function validar(campos, arquivo, imagemObrigatoria) {
  const dados = {
    titulo: texto(campos.titulo),
    descricao: texto(campos.descricao),
    conteudo: texto(campos.conteudo),
    subtipo: texto(campos.subtipo) || null,
    categoriaId: inteiroPositivo(campos.categoria_id),
  };
  if (!dados.titulo) throw new AppError(400, 'Informe o título');
  if (dados.titulo.length > 200) throw new AppError(400, 'O título deve ter no máximo 200 caracteres');
  if (!dados.descricao) throw new AppError(400, 'Informe a descrição');
  if (dados.descricao.length > 500) throw new AppError(400, 'A descrição deve ter no máximo 500 caracteres');
  if (!dados.conteudo) throw new AppError(400, 'Informe o conteúdo');
  if (dados.subtipo && dados.subtipo.length > 40) throw new AppError(400, 'O subtipo deve ter no máximo 40 caracteres');
  if (!dados.categoriaId || !(await categorias.existeAtiva(dados.categoriaId))) {
    throw new AppError(400, 'Categoria inválida');
  }
  if (imagemObrigatoria && !arquivo) throw new AppError(400, 'Envie uma imagem');
  return dados;
}

// Grava a imagem só depois de validar tudo; se o banco falhar, apaga o arquivo.
async function comImagem(arquivo, operacao) {
  const img = arquivo ? await salvarImagem(arquivo) : null;
  try {
    return await operacao(img?.url ?? null);
  } catch (err) {
    await removerArquivo(img?.destino);
    throw err;
  }
}

export async function criar({ campos = {}, arquivo, autorId }) {
  const dados = await validar(campos, arquivo, true);
  return comImagem(arquivo, async (imagemUrl) => {
    const id = await artigos.criar({ ...dados, imagemUrl, autorId });
    return artigos.buscarPorId(id);
  });
}

// Artigo existente e visível para quem age (404 caso contrário).
async function carregar(idParam, usuario) {
  return buscar(idParam, usuario);
}

export async function atualizar({ id, campos = {}, arquivo, usuario }) {
  const artigo = await carregar(id, usuario);
  if (artigo.autor.id !== usuario.id) throw new AppError(403, 'Só o autor pode editar esta publicação');
  if (artigo.arquivado) throw new AppError(403, 'Publicação arquivada pela moderação não pode ser editada');
  const dados = await validar(campos, arquivo, false);
  return comImagem(arquivo, async (imagemUrl) => {
    await artigos.atualizar(artigo.id, { ...dados, imagemUrl });
    return artigos.buscarPorId(artigo.id);
  });
}

export async function excluir({ id, usuario }) {
  const artigo = await carregar(id, usuario);
  if (artigo.autor.id !== usuario.id) throw new AppError(403, 'Só o autor pode excluir esta publicação');
  await artigos.excluir(artigo.id);
}

export async function arquivar({ id, adminId }) {
  const artigo = await carregar(id, null).catch(async (err) => {
    // Arquivado já existe mas não é "visível": distinguir 409 de 404.
    const bruto = inteiroPositivo(id) && (await artigos.buscarPorId(inteiroPositivo(id)));
    if (bruto?.arquivado) throw new AppError(409, 'Publicação já arquivada');
    throw err;
  });
  await transacao(async (db) => {
    await artigos.arquivar(artigo.id, adminId, db);
    // Denúncias pendentes do artigo arquivado ficam resolvidas como procedentes.
    await denuncias.julgar({ id: null, situacao: 'procedente', adminId, doArtigo: artigo.id }, db);
  });
  return artigos.buscarPorId(artigo.id);
}
