// Sessão do usuário no navegador (o papel da antiga "Store"): quem está logado.
// O cookie httpOnly fica com o navegador; aqui só perguntamos à API quem é o usuário.
import { api } from './api.js';

let pedido = null;

export function obterUsuario() {
  pedido ??= api.get('/api/auth/me').then((r) => r.usuario).catch(() => null);
  return pedido;
}

export const ehAdmin = (usuario) => usuario?.papel === 'admin';

// Páginas protegidas: sem login → entrar.html?voltar=<esta página>; sem papel de admin → início.
export async function exigirLogin({ admin = false } = {}) {
  const usuario = await obterUsuario();
  if (!usuario) {
    const voltar = location.pathname + location.search;
    location.replace(`entrar.html?voltar=${encodeURIComponent(voltar)}`);
    return new Promise(() => {}); // a página para aqui enquanto o navegador redireciona
  }
  if (admin && !ehAdmin(usuario)) {
    location.replace('index.html');
    return new Promise(() => {});
  }
  return usuario;
}

export async function sair() {
  await api.post('/api/auth/logout').catch(() => {});
  pedido = Promise.resolve(null);
}

// Após editar o perfil: atualiza o usuário guardado.
export function definirUsuario(usuario) {
  pedido = Promise.resolve(usuario);
}

// Texto/link padrão quando a sessão expira no meio de um formulário (401).
export function linkEntrarDeNovo() {
  return `entrar.html?voltar=${encodeURIComponent(location.pathname + location.search)}`;
}
