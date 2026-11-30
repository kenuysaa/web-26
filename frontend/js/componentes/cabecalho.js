// Cabeçalho comum: marca, menu (o link da página atual fica destacado) e menu da conta.
import { el, trocar } from '../dom.js';
import { marca } from './logo.js';
import { criarAvatar } from './avatar.js';
import { ehAdmin, sair } from '../sessao.js';

function paginaAtual() {
  const arquivo = location.pathname.split('/').pop() || 'index.html';
  return arquivo.endsWith('.html') ? arquivo : `${arquivo}.html`;
}

export function montarCabecalho(usuario) {
  const alvo = document.getElementById('topo');
  if (!alvo) return;
  alvo.className = 'topo';
  const atual = paginaAtual();
  const link = (href, texto) => el('a', { href, class: `menu-link${atual === href ? ' ativo' : ''}`,
    'aria-current': atual === href ? 'page' : null }, texto);

  const menu = el('nav', { class: 'menu', 'aria-label': 'Principal' },
    link('index.html', 'Publicações'),
    link('busca.html', 'Pesquisa'),
    usuario && link('publicar.html', 'Publicar'),
    ehAdmin(usuario) && link('admin.html', 'Painel admin'));

  if (usuario) {
    const lista = el('div', { class: 'conta-menu', hidden: true },
      el('span', { class: 'conta-nome' }, usuario.nome),
      el('a', { href: `perfil.html?id=${usuario.id}` }, 'Meu perfil'),
      !ehAdmin(usuario) && el('a', { href: 'solicitar-admin.html' }, 'Solicitar papel de admin'),
      el('button', { type: 'button', onClick: async () => { await sair(); location.href = 'index.html'; } }, 'Sair'));
    const botao = el('button', { type: 'button', class: 'avatar', style: 'width:44px;height:44px',
      'aria-label': `Conta de ${usuario.nome}`, 'aria-expanded': 'false' }, criarAvatar(usuario.nome, usuario.foto_url));
    const conta = el('div', { class: 'conta' }, botao, lista);
    const alternar = (abrir) => {
      lista.hidden = !abrir;
      botao.setAttribute('aria-expanded', String(abrir));
    };
    botao.addEventListener('click', () => alternar(lista.hidden));
    document.addEventListener('mousedown', (e) => { if (!conta.contains(e.target)) alternar(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') alternar(false); });
    menu.append(conta);
  } else {
    menu.append(el('a', { href: 'entrar.html', class: 'btn btn-pilula', style: 'margin-left:8px' }, 'Entrar'));
  }

  trocar(alvo, el('div', { class: 'container topo-interno' }, marca(), menu));
}
