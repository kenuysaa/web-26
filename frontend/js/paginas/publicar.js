// Publicar (RF02) e editar (RF13) artigo: o mesmo formulário; ?editar=<id> carrega o artigo.
import { api } from '../api.js';
import { el, trocar, $ } from '../dom.js';
import { exigirLogin, ehAdmin } from '../sessao.js';
import { montarCabecalho } from '../componentes/cabecalho.js';
import { montarRodape } from '../componentes/rodape.js';
import { ligarBotoesVoltar } from '../componentes/voltar.js';
import { criarEditorBarra } from '../componentes/editor.js';
import { mostrarErro } from '../componentes/erro.js';
import { corDa } from '../utils/categorias.js';

const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;
const editarId = new URLSearchParams(location.search).get('editar');
const editando = editarId !== null;

const usuario = await exigirLogin();
montarCabecalho(usuario);
montarRodape();
ligarBotoesVoltar();

const campos = { titulo: $('#titulo'), descricao: $('#descricao'), categoria: $('#categoria'), subtipo: $('#subtipo'), conteudo: $('#conteudo') };
let imagem = null;
let previaUrl = '';
let tentou = false;
let categorias = [];

function falta() {
  const lista = [];
  if (!campos.titulo.value.trim()) lista.push('título');
  if (!campos.descricao.value.trim()) lista.push('descrição');
  if (!campos.categoria.value) lista.push('categoria');
  if (!editando && !imagem) lista.push('imagem de capa');
  if (!campos.conteudo.value.trim()) lista.push('conteúdo');
  return lista;
}

// Contadores, bordas de erro e prévia do card — chamados a cada digitação.
function atualizar() {
  $('#n-titulo').textContent = `${campos.titulo.value.length}/200`;
  $('#n-descricao').textContent = `${campos.descricao.value.length}/500`;
  const marca = (alvo, ok) => alvo.classList.toggle('invalido', tentou && !ok);
  marca($('#c-titulo'), campos.titulo.value.trim());
  marca($('#c-descricao'), campos.descricao.value.trim());
  marca($('#c-categoria'), campos.categoria.value);
  marca($('#c-conteudo'), campos.conteudo.value.trim());
  $('#zona-upload').classList.toggle('invalido', tentou && !editando && !imagem);
  const lista = falta();
  $('#faltando').hidden = !(tentou && lista.length);
  trocar($('#faltando'), el('strong', {}, 'Falta preencher:'), ` ${lista.join(', ')}.`);

  const nomeCat = categorias.find((c) => String(c.id) === campos.categoria.value)?.nome;
  const cor = corDa(nomeCat);
  const selo = $('#previa-cat');
  selo.textContent = `${nomeCat ?? 'Categoria'}${campos.subtipo.value ? ` · ${campos.subtipo.value}` : ''}`;
  selo.style.background = nomeCat ? cor.chip : 'var(--sup-2)';
  selo.style.color = nomeCat ? '#fff' : 'var(--marinho)';
  $('#previa-titulo').textContent = campos.titulo.value || 'Título da publicação';
  $('#previa-desc').textContent = campos.descricao.value || 'A descrição curta aparece aqui.';
  const previa = $('#previa-img');
  if (previaUrl) {
    previa.style.background = cor.fundo;
    trocar(previa, el('img', { src: previaUrl, alt: '' }));
  } else {
    trocar(previa, 'Sem imagem');
  }
}

function escolherImagem() {
  const arquivo = $('#imagem').files?.[0] ?? null;
  mostrarErro($('#erro'), null);
  if (!arquivo) return;
  if (!TIPOS.includes(arquivo.type)) return mostrarErro($('#erro'), 'A imagem deve ser jpg, png ou webp');
  if (arquivo.size > MAX_BYTES) return mostrarErro($('#erro'), 'A imagem deve ter no máximo 5 MB');
  imagem = arquivo;
  if (previaUrl.startsWith('blob:')) URL.revokeObjectURL(previaUrl);
  previaUrl = URL.createObjectURL(arquivo);
  $('#info-imagem').textContent = `${arquivo.name} · ${(arquivo.size / 1048576).toFixed(1)} MB`;
  $('#botao-imagem').textContent = 'Trocar imagem';
  atualizar();
}

async function enviar(e) {
  e.preventDefault();
  tentou = true;
  atualizar();
  if (falta().length) return;
  const dados = new FormData($('#form'));
  dados.delete('imagem');
  if (imagem) dados.append('imagem', imagem);
  const botao = $('#enviar');
  botao.disabled = true;
  botao.textContent = 'Salvando…';
  mostrarErro($('#erro'), null);
  try {
    const artigo = editando ? await api.putForm(`/api/artigos/${editarId}`, dados) : await api.postForm('/api/artigos', dados);
    location.href = `artigo.html?id=${artigo.id}`;
  } catch (err) {
    mostrarErro($('#erro'), err);
    botao.disabled = false;
    botao.textContent = editando ? 'Salvar alterações' : 'Publicar';
  }
}

async function carregarEdicao() {
  document.title = 'ADA · Editar publicação';
  $('#titulo-pagina').textContent = 'Editar publicação';
  $('#enviar').textContent = 'Salvar alterações';
  $('#rotulo-imagem').textContent = 'Imagem de capa (opcional: mantém a atual)';
  $('#botao-imagem').textContent = 'Trocar imagem';
  $('#cancelar').href = `artigo.html?id=${editarId}`;
  const a = await api.get(`/api/artigos/${encodeURIComponent(editarId)}`);
  if (a.autor.id !== usuario.id) throw { mensagem: 'Só o autor pode editar esta publicação' };
  if (a.arquivado) throw { mensagem: 'Publicação arquivada pela moderação não pode ser editada' };
  campos.titulo.value = a.titulo;
  campos.descricao.value = a.descricao;
  campos.categoria.value = String(a.categoria.id);
  campos.subtipo.value = a.subtipo ?? '';
  campos.conteudo.value = a.conteudo;
  previaUrl = a.imagem_url;
}

try {
  categorias = await api.get('/api/categorias');
  campos.categoria.append(...categorias.map((c) => el('option', { value: c.id }, c.nome)));
  if (editando) await carregarEdicao();
  $('#previa-autor').textContent = `${usuario.nome} · hoje`;
  $('#caixa-moderar').hidden = ehAdmin(usuario);
  $('#barra-editor').replaceWith(criarEditorBarra(campos.conteudo));
  $('#imagem').addEventListener('change', escolherImagem);
  $('#form').addEventListener('input', atualizar);
  $('#form').addEventListener('change', atualizar);
  $('#form').addEventListener('submit', enviar);
  atualizar();
  $('#aviso').remove();
  $('#pagina').hidden = false;
} catch (err) {
  trocar($('#aviso'), el('div', { class: 'container pagina' }, el('div', { class: 'vazio' },
    el('strong', {}, err.status === 404 ? 'Publicação não encontrada' : 'Não é possível editar'),
    el('span', {}, err.mensagem ?? 'Erro ao carregar'),
    el('a', { href: 'index.html', class: 'btn btn-pilula' }, 'Ver publicações'))));
}
