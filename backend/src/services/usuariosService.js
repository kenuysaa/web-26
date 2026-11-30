import { AppError } from '../errors.js';
import { transacao } from '../db/pool.js';
import * as usuarios from '../repositories/usuariosRepository.js';
import * as artigos from '../repositories/artigosRepository.js';
import { inteiroPositivo } from './artigosService.js';
import { usuarioPublico } from './authService.js';
import { salvarImagem, removerArquivo } from '../utils/imagens.js';

const NAO_ENCONTRADO = 'Usuário não encontrado';
const ULTIMO_ADMIN = 'Você é o último administrador';

export async function perfil(idParam) {
  const id = inteiroPositivo(idParam);
  const p = id && (await usuarios.perfil(id));
  if (!p) throw new AppError(404, NAO_ENCONTRADO);
  return p;
}

// Lista do autor; artigos arquivados pela moderação só aparecem para o próprio dono.
export async function artigosDe({ id, usuario }) {
  const p = await perfil(id);
  const { itens } = await artigos.listar({ autorId: p.id, incluirArquivados: usuario?.id === p.id });
  return itens;
}

export async function atualizarMe({ usuario, curso, arquivo }) {
  let cursoNovo = null;
  if (curso !== undefined) {
    cursoNovo = String(curso).trim();
    if (!cursoNovo) throw new AppError(400, 'Informe o curso');
    if (cursoNovo.length > 120) throw new AppError(400, 'O curso deve ter no máximo 120 caracteres');
  }
  const img = arquivo ? await salvarImagem(arquivo) : null;
  try {
    await usuarios.atualizar(usuario.id, { curso: cursoNovo, fotoUrl: img?.url ?? null });
  } catch (err) {
    await removerArquivo(img?.destino);
    throw err;
  }
  return usuarioPublico(await usuarios.buscarPorId(usuario.id));
}

export async function excluirMe(usuario) {
  await transacao(async (db) => {
    if (usuario.papel === 'admin') {
      await usuarios.travarAdmins(db);
      if ((await usuarios.contarAdmins(db)) <= 1) throw new AppError(409, ULTIMO_ADMIN);
    }
    await usuarios.excluir(usuario.id, null, db);
  });
}

export function listarAdmins(busca) {
  const termo = String(busca ?? '').replace(/\0/g, '').trim().slice(0, 100);
  return usuarios.listarAdmins(termo || null);
}

// Ações do admin valem só sobre OUTRAS contas de admin, e o sistema nunca fica sem admin.
// Tudo numa transação com as linhas de admin travadas: duas ações simultâneas não passam juntas.
async function comAlvoAdmin(idParam, adminId, acao) {
  const id = inteiroPositivo(idParam);
  if (id === adminId) throw new AppError(409, 'Você não pode alterar a própria conta aqui');
  return transacao(async (db) => {
    await usuarios.travarAdmins(db);
    const ator = await usuarios.buscarPorId(adminId, db);
    if (ator?.papel !== 'admin') throw new AppError(403, 'Acesso restrito a administradores');
    const alvo = id && (await usuarios.buscarPorId(id, db));
    if (!alvo || alvo.papel !== 'admin') throw new AppError(404, 'Administrador não encontrado');
    if ((await usuarios.contarAdmins(db)) <= 1) throw new AppError(409, ULTIMO_ADMIN);
    return acao(alvo, db);
  });
}

export async function rebaixar({ id, papel, adminId }) {
  if (papel !== 'usuario') throw new AppError(400, "O único papel permitido aqui é 'usuario'");
  return comAlvoAdmin(id, adminId, async (alvo, db) => {
    await usuarios.definirPapel(alvo.id, 'usuario', db);
    return { id: alvo.id, papel: 'usuario' };
  });
}

export async function excluirAdmin({ id, adminId }) {
  await comAlvoAdmin(id, adminId, (alvo, db) => usuarios.excluir(alvo.id, adminId, db));
}
