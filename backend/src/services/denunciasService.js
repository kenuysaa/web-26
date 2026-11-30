import { AppError } from '../errors.js';
import { transacao } from '../db/pool.js';
import * as denuncias from '../repositories/denunciasRepository.js';
import * as artigos from '../repositories/artigosRepository.js';
import { buscar as buscarArtigo, inteiroPositivo } from './artigosService.js';

export const TIPOS_DENUNCIA = ['plagio', 'ofensivo', 'falso', 'outro'];
const SITUACOES_FILTRO = ['pendente', 'procedente', 'improcedente'];
const NAO_ENCONTRADA = 'Denúncia não encontrada';

// RF04 — só usuários institucionais denunciam, nunca o próprio artigo.
export async function criar({ artigoId, usuario, tipo, motivo }) {
  const artigo = await buscarArtigo(artigoId, null); // 404 se não está visível ao público
  if (artigo.autor.id === usuario.id) throw new AppError(400, 'Você não pode denunciar a própria publicação');
  if (!TIPOS_DENUNCIA.includes(tipo)) throw new AppError(400, 'Escolha o tipo do problema');
  const detalhes = String(motivo ?? '').trim();
  if (!detalhes) throw new AppError(400, 'Descreva o problema');
  if (detalhes.length > 500) throw new AppError(400, 'Os detalhes devem ter no máximo 500 caracteres');
  try {
    return await denuncias.criar({ tipo, motivo: detalhes, artigoId: artigo.id, denuncianteId: usuario.id });
  } catch (err) {
    if (err.code === '23505') throw new AppError(409, 'Você já denunciou esta publicação');
    throw err;
  }
}

export function minhas(usuarioId) {
  return denuncias.listarDoUsuario(usuarioId);
}

export async function cancelar({ id, usuarioId }) {
  const d = inteiroPositivo(id) && (await denuncias.buscarPorId(inteiroPositivo(id)));
  if (!d || d.denunciante_id !== usuarioId) throw new AppError(404, NAO_ENCONTRADA);
  if (d.situacao !== 'pendente') throw new AppError(409, 'Só denúncias pendentes podem ser canceladas');
  await denuncias.cancelar(d.id);
}

export function listarAdmin(situacao) {
  if (situacao === 'todas') return denuncias.listar(null);
  return denuncias.listar(SITUACOES_FILTRO.includes(situacao) ? situacao : 'pendente');
}

// RNF06 — procedente arquiva o artigo e fecha as outras denúncias pendentes dele, numa transação.
export async function julgar({ id, situacao, adminId }) {
  if (!['procedente', 'improcedente'].includes(situacao)) {
    throw new AppError(400, 'Situação deve ser procedente ou improcedente');
  }
  const idNum = inteiroPositivo(id);
  return transacao(async (db) => {
    const d = idNum && (await denuncias.buscarPorId(idNum, db));
    if (!d) throw new AppError(404, NAO_ENCONTRADA);
    if (d.situacao !== 'pendente') throw new AppError(409, 'Denúncia já julgada');
    if (situacao === 'procedente') {
      await artigos.arquivar(d.artigo_id, adminId, db);
      await denuncias.julgar({ id: d.id, situacao, adminId, doArtigo: d.artigo_id }, db);
    } else {
      await denuncias.julgar({ id: d.id, situacao, adminId }, db);
    }
    return { id: d.id, situacao };
  });
}
