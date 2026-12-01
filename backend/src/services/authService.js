import bcrypt from 'bcryptjs';
import { AppError } from '../errors.js';
import { emailInstitucionalValido, normalizarEmail } from '../utils/email.js';
import * as usuarios from '../repositories/usuariosRepository.js';
import * as diretorio from '../repositories/diretorioRepository.js';

const CREDENCIAIS_INVALIDAS = 'E-mail ou senha inválidos';

export function usuarioPublico(u) {
  return {
    id: u.id, nome: u.nome, email: u.email, papel: u.papel,
    vinculo: u.vinculo, curso: u.curso, foto_url: u.foto_url ?? null,
  };
}

// RF01 simulado: o e-mail precisa constar no diretório da UFAM e não ter conta ativa.
// Quem excluiu a própria conta pode voltar; quem foi excluído por admin, não.
async function validarParaCadastro(email) {
  const emailNorm = normalizarEmail(email);
  if (!emailInstitucionalValido(emailNorm) || emailNorm.length > 150) {
    throw new AppError(400, 'Use seu e-mail institucional da UFAM');
  }
  const pessoa = await diretorio.buscarPorEmail(emailNorm);
  if (!pessoa) throw new AppError(404, 'E-mail não consta no diretório da UFAM');
  const ultima = await usuarios.buscarUltimaPorEmail(emailNorm);
  if (ultima && !ultima.excluido_em) throw new AppError(409, 'Este e-mail já tem conta');
  if (ultima?.excluido_por_admin_id) throw new AppError(409, 'Esta conta foi desativada por um administrador');
  return { emailNorm, pessoa };
}

export async function verificarEmail(email) {
  const { pessoa } = await validarParaCadastro(email);
  return { nome: pessoa.nome, vinculo: pessoa.vinculo, curso: pessoa.curso_setor };
}

export async function cadastrar({ email, senha }) {
  const { emailNorm, pessoa } = await validarParaCadastro(email);
  if (typeof senha !== 'string' || senha.length < 8) {
    throw new AppError(400, 'A senha deve ter pelo menos 8 caracteres');
  }
  const senhaHash = await bcrypt.hash(senha, 10);
  try {
    const u = await usuarios.criar({
      email: emailNorm, senhaHash, nome: pessoa.nome, vinculo: pessoa.vinculo, curso: pessoa.curso_setor,
    });
    return usuarioPublico(u);
  } catch (err) {
    if (err.code === '23505') throw new AppError(409, 'Este e-mail já tem conta'); // corrida entre dois cadastros
    throw err;
  }
}

export async function autenticar({ email, senha }) {
  const usuario = await usuarios.buscarPorEmail(normalizarEmail(email));
  const ok = usuario && typeof senha === 'string' && (await bcrypt.compare(senha, usuario.senha_hash));
  if (!ok) throw new AppError(401, CREDENCIAIS_INVALIDAS);
  return usuarioPublico(usuario);
}

export async function buscarUsuario(id) {
  const usuario = await usuarios.buscarPorId(id);
  return usuario ? usuarioPublico(usuario) : null;
}
