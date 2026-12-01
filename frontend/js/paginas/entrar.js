// Entrar (RF01) e Criar conta em 2 passos pelo diretório simulado da UFAM (RF11).
import { api } from '../api.js';
import { $, trocar } from '../dom.js';
import { marca } from '../componentes/logo.js';
import { icone } from '../componentes/icones.js';
import { ligarBotoesVoltar } from '../componentes/voltar.js';
import { emailInstitucionalValido, normalizarEmail } from '../utils/email.js';
import { destinoSeguro } from '../utils/destino.js';
import { VINCULOS } from '../utils/categorias.js';

const params = new URLSearchParams(location.search);
const estado = { modo: params.get('modo') === 'cadastro' ? 'cadastro' : 'entrar', pessoa: null, enviando: false, verSenha: false };
const email = $('#email');
const senha = $('#senha');

$('#marca').replaceWith(marca({ claro: true }));
ligarBotoesVoltar();

function mostrarErro(msg) {
  $('#erro').textContent = msg;
  $('#erro').hidden = !msg;
}

function atualizar() {
  const cadastro = estado.modo === 'cadastro';
  const emailNorm = normalizarEmail(email.value);
  const valido = emailInstitucionalValido(emailNorm);
  const digitou = email.value.trim().length > 0;

  $('#aba-entrar').setAttribute('aria-selected', String(!cadastro));
  $('#aba-cadastro').setAttribute('aria-selected', String(cadastro));
  $('#titulo').textContent = cadastro ? 'Criar conta' : 'Entrar';
  $('#subtitulo').textContent = !cadastro ? 'Use seu e-mail institucional e sua senha.'
    : estado.pessoa ? 'Encontramos você no diretório da UFAM. Agora crie uma senha.'
      : 'Informe seu e-mail institucional; vamos conferir no diretório da UFAM.';

  $('#campo-email').classList.toggle('invalido', digitou && !valido);
  const ajuda = $('#email-ajuda');
  ajuda.className = `dica${digitou ? (valido ? ' ok' : ' ruim') : ''}`;
  ajuda.textContent = !digitou ? 'Use seu e-mail @ufam.edu.br.' : valido ? 'E-mail institucional válido.' : 'Somente e-mails @ufam.edu.br são aceitos.';
  email.disabled = Boolean(estado.pessoa);

  $('#ficha').hidden = !estado.pessoa;
  if (estado.pessoa) {
    $('#ficha-nome').textContent = estado.pessoa.nome;
    $('#ficha-dados').textContent = `${VINCULOS[estado.pessoa.vinculo] ?? estado.pessoa.vinculo} · ${estado.pessoa.curso}`;
  }

  $('#campo-senha').hidden = cadastro && !estado.pessoa;
  $('#rotulo-senha').textContent = cadastro ? 'Crie uma senha' : 'Senha';
  $('#dica-senha').hidden = !cadastro;
  senha.autocomplete = cadastro ? 'new-password' : 'current-password';
  senha.type = estado.verSenha ? 'text' : 'password';
  const olho = $('#ver-senha');
  trocar(olho, icone(estado.verSenha ? 'olhoFechado' : 'olho'));
  olho.setAttribute('aria-label', estado.verSenha ? 'Ocultar senha' : 'Mostrar senha');
  olho.setAttribute('aria-pressed', String(estado.verSenha));

  const botao = $('#enviar');
  botao.disabled = !valido || estado.enviando;
  botao.textContent = estado.enviando ? 'Aguarde…' : !cadastro ? 'Entrar' : estado.pessoa ? 'Criar conta' : 'Verificar e-mail';
}

function trocarModo(modo) {
  Object.assign(estado, { modo, pessoa: null });
  senha.value = '';
  mostrarErro('');
  atualizar();
}

$('#aba-entrar').addEventListener('click', () => trocarModo('entrar'));
$('#aba-cadastro').addEventListener('click', () => trocarModo('cadastro'));
$('#trocar-email').addEventListener('click', () => { estado.pessoa = null; senha.value = ''; atualizar(); email.focus(); });
$('#ver-senha').addEventListener('click', () => { estado.verSenha = !estado.verSenha; atualizar(); });
email.addEventListener('input', atualizar);

$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const cadastro = estado.modo === 'cadastro';
  const emailNorm = normalizarEmail(email.value);
  if (!emailInstitucionalValido(emailNorm)) return mostrarErro('Use seu e-mail institucional da UFAM');
  if (!cadastro && !senha.value) return mostrarErro('Informe a senha');
  if (cadastro && estado.pessoa && senha.value.length < 8) return mostrarErro('A senha deve ter pelo menos 8 caracteres');
  mostrarErro('');
  estado.enviando = true;
  atualizar();
  try {
    if (!cadastro) {
      await api.post('/api/auth/login', { email: emailNorm, senha: senha.value });
    } else if (!estado.pessoa) {
      estado.pessoa = await api.post('/api/auth/verificar-email', { email: emailNorm });
      return;
    } else {
      await api.post('/api/auth/cadastro', { email: emailNorm, senha: senha.value });
    }
    location.replace(destinoSeguro(params.get('voltar')));
  } catch (err) {
    mostrarErro(err.mensagem ?? 'Não foi possível continuar');
  } finally {
    estado.enviando = false;
    atualizar();
    if (estado.pessoa && estado.modo === 'cadastro') senha.focus();
  }
});

atualizar();
