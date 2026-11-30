import { AppError } from '../errors.js';
import { transacao } from '../db/pool.js';
import * as solicitacoes from '../repositories/solicitacoesRepository.js';
import { inteiroPositivo } from './artigosService.js';

const SITUACOES_FILTRO = ['pendente', 'aprovada', 'recusada', 'cancelada'];

// RF10 — usuário institucional pede o papel de administrador.
export async function criar({ usuario, motivo }) {
  if (usuario.papel === 'admin') throw new AppError(409, 'Você já é administrador');
  const texto = String(motivo ?? '').trim();
  if (!texto) throw new AppError(400, 'Conte por que você quer ser administrador');
  if (texto.length > 500) throw new AppError(400, 'O motivo deve ter no máximo 500 caracteres');
  try {
    return await solicitacoes.criar({ usuarioId: usuario.id, motivo: texto });
  } catch (err) {
    if (err.code === '23505') throw new AppError(409, 'Você já tem uma solicitação pendente');
    throw err;
  }
}

export function minha(usuarioId) {
  return solicitacoes.maisRecente(usuarioId);
}

export async function cancelar(usuarioId) {
  const s = await solicitacoes.cancelarPendente(usuarioId);
  if (!s) throw new AppError(404, 'Nenhuma solicitação pendente');
  return s;
}

export function listarAdmin(situacao) {
  if (situacao === 'todas') return solicitacoes.listar(null);
  return solicitacoes.listar(SITUACOES_FILTRO.includes(situacao) ? situacao : 'pendente');
}

// Aprovar promove o usuário a admin na mesma transação.
export async function decidir({ id, decisao, justificativa, adminId }) {
  if (!['aprovada', 'recusada'].includes(decisao)) throw new AppError(400, 'Decisão deve ser aprovada ou recusada');
  const just = String(justificativa ?? '').trim() || null;
  if (decisao === 'recusada' && !just) throw new AppError(400, 'Informe a justificativa da recusa');
  if (just && just.length > 500) throw new AppError(400, 'A justificativa deve ter no máximo 500 caracteres');
  const idNum = inteiroPositivo(id);
  return transacao(async (db) => {
    const s = idNum && (await solicitacoes.buscarPorId(idNum, db));
    if (!s) throw new AppError(404, 'Solicitação não encontrada');
    if (s.situacao !== 'pendente') throw new AppError(409, 'Solicitação já avaliada');
    const atualizada = await solicitacoes.decidir({ id: s.id, decisao, justificativa: just, adminId }, db);
    if (decisao === 'aprovada') {
      await db.query("UPDATE usuarios SET papel = 'admin' WHERE id = $1", [s.usuario_id]);
    }
    return atualizada;
  });
}

