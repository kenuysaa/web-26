// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { criarCard } from './card.js';
import { criarPaginacao } from './paginacao.js';
import { abrirModal } from './modal.js';
import { montarCabecalho } from './cabecalho.js';
import { criarEditorBarra } from './editor.js';

const artigo = {
  id: 7, titulo: '<img src=x onerror=alert(1)> Título', descricao: 'd', imagem_url: '/uploads/a.png', subtipo: 'PIBIC',
  publicado_em: '2026-11-20T12:00:00Z', arquivado: false,
  autor: { id: 1, nome: 'Ana' }, categoria: { id: 2, nome: 'Pesquisa Científica' },
};

beforeEach(() => { document.body.innerHTML = '<header id="topo"></header>'; });

describe('componentes', () => {
  it('card aponta para artigo.html?id= e mostra o título como texto', () => {
    const card = criarCard(artigo);
    expect(card.getAttribute('href')).toBe('artigo.html?id=7');
    expect(card.querySelector('.card-titulo').textContent).toContain('<img');
    expect(card.querySelectorAll('img')).toHaveLength(1); // só a capa
    expect(card.querySelector('.selo').textContent).toBe('Pesquisa Científica · PIBIC');
  });

  it('paginação some com uma página e chama aoIr', () => {
    expect(criarPaginacao({ pagina: 1, totalPaginas: 1, aoIr: () => {} })).toBeNull();
    const aoIr = vi.fn();
    const nav = criarPaginacao({ pagina: 1, totalPaginas: 3, aoIr });
    nav.querySelector('[aria-current="page"]').nextElementSibling.click();
    expect(aoIr).toHaveBeenCalledWith(2);
  });

  it('modal fecha com Esc e chama aoFechar', () => {
    const aoFechar = vi.fn();
    abrirModal({ titulo: 'Oi', conteudo: document.createTextNode('x'), aoFechar });
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(aoFechar).toHaveBeenCalledOnce();
  });

  it('cabeçalho mostra Painel admin só para admin e Entrar para visitante', () => {
    montarCabecalho({ id: 1, nome: 'Admin ADA', papel: 'admin' });
    expect(document.querySelector('a[href="admin.html"]')).not.toBeNull();
    montarCabecalho({ id: 2, nome: 'Maria', papel: 'usuario' });
    expect(document.querySelector('a[href="admin.html"]')).toBeNull();
    expect(document.querySelector('a[href="perfil.html?id=2"]')).not.toBeNull();
    montarCabecalho(null);
    expect(document.querySelector('a[href="entrar.html"]').textContent).toBe('Entrar');
  });

  it('barra do editor envolve a seleção em **negrito**', () => {
    const ta = document.createElement('textarea');
    ta.value = 'olá mundo';
    document.body.append(ta);
    ta.setSelectionRange(4, 9);
    criarEditorBarra(ta).querySelector('[aria-label="Negrito"]').click();
    expect(ta.value).toBe('olá **mundo**');
  });
});

describe('sessão expirada (401) dentro de modais', () => {
  it('confirmar() mostra o link para entrar de novo', async () => {
    const { confirmar } = await import('./modal.js');
    confirmar({ titulo: 'X', texto: 't', botao: 'OK', acao: () => Promise.reject({ status: 401, mensagem: 'Faça login para continuar' }) });
    [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent === 'OK').click();
    await new Promise((r) => setTimeout(r, 0));
    const link = document.querySelector('[role=dialog] .erro a');
    expect(link?.textContent).toBe('Entrar de novo');
    expect(link.getAttribute('href')).toMatch(/^entrar\.html\?voltar=/);
  });
});
