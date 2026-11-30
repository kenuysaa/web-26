// Front-end em HTML, CSS e JS puros: o Express serve só o que é do site (lista explícita)
// e redireciona as URLs da versão antiga (React) para as páginas novas.
import path from 'node:path';
import express, { Router } from 'express';
import { config } from '../config.js';

export const PAGINAS = ['index', 'busca', 'artigo', 'entrar', 'publicar', 'perfil', 'solicitar-admin', 'admin'];
const PASTAS = ['css', 'fontes', 'js', 'img'];

// Monta "destino?params" juntando parâmetros fixos com a query original.
function redirecionar(res, destino, fixos, query) {
  const params = new URLSearchParams(fixos);
  for (const [k, v] of Object.entries(query)) params.append(k, Array.isArray(v) ? v[0] : v);
  const qs = params.toString();
  res.redirect(302, qs ? `${destino}?${qs}` : destino);
}

export function rotasFront() {
  const r = Router();
  const dir = config.frontendDir;
  const paginas = path.join(dir, 'paginas'); // os .html ficam em frontend/paginas/, servidos na raiz do site

  // URLs antigas da versão React
  r.get('/artigos/:id/editar', (req, res) => redirecionar(res, '/publicar.html', { editar: req.params.id }, req.query));
  r.get('/artigos/:id', (req, res) => redirecionar(res, '/artigo.html', { id: req.params.id }, req.query));
  r.get('/perfil/:id', (req, res) => redirecionar(res, '/perfil.html', { id: req.params.id }, req.query));
  r.get('/login', (req, res) => redirecionar(res, '/entrar.html', {}, req.query));
  for (const nome of ['publicar', 'busca', 'admin', 'solicitar-admin']) {
    r.get(`/${nome}`, (req, res) => redirecionar(res, `/${nome}.html`, {}, req.query));
  }

  // Páginas: /, /<nome>.html e /<nome>
  r.get('/', (_req, res) => res.sendFile(path.join(paginas, 'index.html')));
  for (const nome of PAGINAS) {
    r.get([`/${nome}.html`, `/${nome}`], (_req, res) => res.sendFile(path.join(paginas, `${nome}.html`)));
  }

  // Pastas públicas; arquivos de teste nunca são servidos.
  // Compara já decodificado e sem diferenciar maiúsculas (o express.static decodifica %2e etc.).
  r.use((req, res, next) => {
    let caminho;
    try {
      caminho = decodeURIComponent(req.path).toLowerCase();
    } catch {
      return res.status(400).type('html').send(PAGINA_404);
    }
    return caminho.endsWith('.test.js') ? res.status(404).type('html').send(PAGINA_404) : next();
  });
  for (const pasta of PASTAS) r.use(`/${pasta}`, express.static(path.join(dir, pasta), { fallthrough: true }));

  r.use((_req, res) => res.status(404).type('html').send(PAGINA_404));
  return r;
}

const PAGINA_404 = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Página não encontrada · ADA</title>
<link rel="stylesheet" href="/css/styles.css"></head><body><main class="container pagina">
<div class="vazio"><strong>Página não encontrada</strong><span>O endereço pode estar errado.</span>
<a class="btn btn-pilula" href="/index.html">Ver publicações</a></div></main></body></html>`;
