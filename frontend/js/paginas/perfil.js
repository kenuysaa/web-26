// Perfil (RF15): dados do autor e artigos. No próprio perfil: editar (RF16), minhas denúncias (RF18),
// solicitação de admin e excluir conta (RF17).
import { api } from '../api.js';
import { el, trocar, $ } from '../dom.js';
import { obterUsuario, exigirLogin, ehAdmin, definirUsuario, sair } from '../sessao.js';
import { montarCabecalho } from '../componentes/cabecalho.js';
import { montarRodape } from '../componentes/rodape.js';
import { criarAvatar } from '../componentes/avatar.js';
import { criarCard } from '../componentes/card.js';
import { abrirModal, confirmar } from '../componentes/modal.js';
import { mostrarErro } from '../componentes/erro.js';
import { TIPOS_DENUNCIA, VINCULOS } from '../utils/categorias.js';
import { dataExtenso } from '../utils/data.js';

const NOME_TIPO = Object.fromEntries(TIPOS_DENUNCIA.map((t) => [t.id, t.titulo]));
const SITUACAO = { pendente: 'Pendente', procedente: 'Procedente', improcedente: 'Improcedente', aprovada: 'Aprovada', recusada: 'Recusada', cancelada: 'Cancelada' };
const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
const situacao = (valor) => el('span', { class: `situacao situacao-${valor}` }, SITUACAO[valor] ?? valor);

// perfil.html sem ?id = o próprio perfil (exige login).
let id = new URLSearchParams(location.search).get('id');
let usuario = await obterUsuario();
if (!id) {
  usuario = await exigirLogin();
  location.replace(`perfil.html?id=${usuario.id}`);
  await new Promise(() => {}); // para aqui enquanto o navegador troca de página
}
montarCabecalho(usuario);
montarRodape();
const pagina = $('#pagina');
const proprio = usuario && String(usuario.id) === id;

function editarPerfil() {
  const curso = el('input', { maxlength: 120, value: usuario.curso });
  const foto = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', style: 'height:auto;padding:10px' });
  const erro = el('p', { class: 'erro', role: 'alert', hidden: true });
  const salvar = el('button', { class: 'btn' }, 'Salvar');
  const form = el('form', { novalidate: true, style: 'display:flex;flex-direction:column;gap:16px' },
    el('label', { class: 'campo' }, 'Nome', el('input', { value: usuario.nome, disabled: true }),
      el('span', { class: 'dica' }, 'Vem do diretório da UFAM e não pode ser alterado aqui.')),
    el('label', { class: 'campo' }, 'Curso ou setor', curso),
    el('label', { class: 'campo' }, 'Foto de perfil', foto, el('span', { class: 'dica' }, 'JPG, PNG ou WebP de até 5 MB.')),
    erro,
    el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'btn btn-sec', onClick: () => modal.fechar() }, 'Cancelar'), salvar));
  const modal = abrirModal({ titulo: 'Editar perfil', conteudo: form });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const arquivo = foto.files?.[0];
    if (!curso.value.trim()) return mostrarErro(erro, 'Informe o curso');
    if (arquivo && !TIPOS.includes(arquivo.type)) return mostrarErro(erro, 'A imagem deve ser jpg, png ou webp');
    if (arquivo && arquivo.size > 5 * 1024 * 1024) return mostrarErro(erro, 'A imagem deve ter no máximo 5 MB');
    const dados = new FormData();
    dados.append('curso', curso.value.trim());
    if (arquivo) dados.append('foto', arquivo);
    salvar.disabled = true;
    try {
      definirUsuario((await api.patchForm('/api/usuarios/me', dados)).usuario);
      location.reload();
    } catch (err) {
      mostrarErro(erro, err);
      salvar.disabled = false;
    }
  });
}

function excluirConta(qtd) {
  confirmar({
    titulo: 'Excluir sua conta?',
    texto: `Você sai da conta agora, e suas ${qtd} publicações deixam de aparecer para os leitores.`,
    botao: 'Excluir minha conta', perigo: true,
    acao: async () => { await api.del('/api/usuarios/me'); await sair(); location.replace('index.html'); },
  });
}

async function secaoDenuncias() {
  const lista = await api.get('/api/denuncias/minhas').catch(() => []);
  const secao = el('section', { class: 'secao', 'aria-label': 'Minhas denúncias' }, el('h2', {}, 'Minhas denúncias'));
  if (!lista.length) secao.append(el('p', { class: 'subtitulo' }, 'Você não fez nenhuma denúncia.'));
  for (const d of lista) {
    const linha = el('div', { class: 'linha-item' },
      el('div', {},
        situacao(d.situacao),
        el('a', { href: `artigo.html?id=${d.artigo.id}`, style: 'font-weight:600;color:var(--marinho)' }, d.artigo.titulo),
        el('span', {}, `${NOME_TIPO[d.tipo]} · ${dataExtenso(d.criado_em)} · “${d.motivo}”`)),
      d.situacao === 'pendente' && el('button', { type: 'button', class: 'btn btn-sec btn-pequeno', onClick: async () => {
        await api.del(`/api/denuncias/${d.id}`).catch(() => {});
        linha.remove();
      } }, 'Cancelar denúncia'));
    secao.append(linha);
  }
  return secao;
}

async function caixaSolicitacao() {
  const s = await api.get('/api/solicitacoes/minha').catch(() => null);
  return el('section', { class: 'caixa-info', 'aria-label': 'Papel de administrador' },
    el('strong', {}, 'Papel de administrador'),
    s ? el('span', {}, 'Sua última solicitação está ', situacao(s.situacao)) : el('span', {}, 'Você pode pedir para ajudar a moderar a ADA.'),
    el('a', { href: 'solicitar-admin.html', class: 'btn btn-contorno btn-pequeno', style: 'align-self:flex-start' },
      s ? 'Ver solicitação' : 'Solicitar papel de administrador'));
}

try {
  if (!/^\d+$/.test(id ?? '')) throw { status: 404 };
  const [perfil, artigos] = await Promise.all([api.get(`/api/usuarios/${id}`), api.get(`/api/usuarios/${id}/artigos`)]);
  document.title = `ADA · ${perfil.nome}`;
  trocar(pagina,
    el('section', { class: 'perfil-topo' },
      criarAvatar(perfil.nome, perfil.foto_url, 112),
      el('div', { class: 'perfil-dados' },
        perfil.papel === 'admin' && el('span', { class: 'papel' }, 'Administrador'),
        el('h1', {}, perfil.nome),
        el('span', {}, `${VINCULOS[perfil.vinculo] ?? perfil.vinculo} · ${perfil.curso}`),
        el('span', { style: 'font-size:14px' }, `Membro desde ${dataExtenso(perfil.criado_em)}`)),
      proprio && el('div', { class: 'acoes' },
        el('button', { type: 'button', class: 'btn btn-contorno', onClick: editarPerfil }, 'Editar perfil'),
        el('a', { href: 'publicar.html', class: 'btn' }, 'Nova publicação'))),
    el('section', { class: 'secao', 'aria-label': 'Publicações' },
      el('h2', {}, `${proprio ? 'Minhas publicações' : 'Publicações'} (${artigos.length})`),
      artigos.length
        ? el('div', { class: 'grade' }, artigos.map(criarCard))
        : el('div', { class: 'vazio' }, el('strong', {}, 'Nenhuma publicação ainda'),
          proprio && el('a', { href: 'publicar.html', class: 'btn btn-pilula' }, 'Publicar meu primeiro artigo'))));
  if (proprio) {
    pagina.append(await secaoDenuncias());
    if (!ehAdmin(usuario)) pagina.append(await caixaSolicitacao());
    pagina.append(el('section', { class: 'zona-perigo' },
      el('div', {}, el('strong', {}, 'Excluir minha conta'),
        el('span', {}, 'Sua conta é desativada e suas publicações deixam de aparecer. Você pode criar uma conta nova depois.')),
      el('button', { type: 'button', class: 'btn btn-perigo', onClick: () => excluirConta(artigos.length) }, 'Excluir conta')));
  }
} catch (e) {
  const naoEncontrado = e?.status === 404;
  trocar(pagina, el('div', { class: 'vazio' }, el('strong', {}, naoEncontrado ? 'Perfil não encontrado' : 'Erro ao carregar o perfil'),
    el('span', {}, naoEncontrado ? 'A conta pode ter sido desativada.' : (e?.mensagem ?? 'Tente novamente.')),
    el('a', { href: 'index.html', class: 'btn btn-pilula' }, 'Ver publicações')));
}
