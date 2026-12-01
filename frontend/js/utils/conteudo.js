// Converte a marcação simples do editor em elementos do DOM — sempre com textContent, então HTML
// no texto aparece como texto. Blocos: "## " subtítulo, "> " citação, "- " lista, parágrafos
// separados por linha em branco. Dentro do bloco: **negrito** e *itálico*.
const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;

function inline(texto) {
  return texto.split(INLINE).filter(Boolean).map((parte) => {
    if (parte.startsWith('**') && parte.endsWith('**') && parte.length > 4) return criar('strong', parte.slice(2, -2));
    if (parte.startsWith('*') && parte.endsWith('*') && parte.length > 2) return criar('em', parte.slice(1, -1));
    return document.createTextNode(parte);
  });
}

function criar(tag, texto) {
  const e = document.createElement(tag);
  e.textContent = texto;
  return e;
}

function bloco(tag, filhos) {
  const e = document.createElement(tag);
  e.append(...filhos);
  return e;
}

export function renderConteudo(texto) {
  const frag = document.createDocumentFragment();
  let paragrafo = [];
  let lista = [];
  const fecharParagrafo = () => {
    if (paragrafo.length) {
      const nos = paragrafo.flatMap((linha, i) => (i ? [document.createElement('br')] : []).concat(inline(linha)));
      frag.append(bloco('p', nos));
    }
    paragrafo = [];
  };
  const fecharLista = () => {
    if (lista.length) frag.append(bloco('ul', lista.map((item) => bloco('li', inline(item)))));
    lista = [];
  };

  for (const linha of String(texto ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    const t = linha.trim();
    if (t.startsWith('- ')) {
      fecharParagrafo();
      lista.push(t.slice(2));
      continue;
    }
    fecharLista();
    if (!t) fecharParagrafo();
    else if (t.startsWith('## ')) { fecharParagrafo(); frag.append(bloco('h2', inline(t.slice(3)))); }
    else if (t.startsWith('> ')) { fecharParagrafo(); frag.append(bloco('blockquote', inline(t.slice(2)))); }
    else paragrafo.push(t);
  }
  fecharLista();
  fecharParagrafo();
  return frag;
}
