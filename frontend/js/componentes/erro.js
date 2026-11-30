// Mostra um erro da API num elemento .erro; 401 (sessão expirada) ganha o link para entrar de novo.
import { trocar, el } from '../dom.js';
import { linkEntrarDeNovo } from '../sessao.js';

export function mostrarErro(alvo, erro) {
  if (!erro) {
    alvo.hidden = true;
    return;
  }
  const texto = typeof erro === 'string' ? erro : erro.mensagem ?? 'Não foi possível concluir';
  if (erro?.status === 401) {
    trocar(alvo, 'Sua sessão expirou. ', el('a', { href: linkEntrarDeNovo() }, 'Entrar de novo'));
  } else {
    trocar(alvo, texto);
  }
  alvo.hidden = false;
}
