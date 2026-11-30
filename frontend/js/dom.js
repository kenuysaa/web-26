// el(tag, atributos, ...filhos): cria um elemento do DOM.
// Texto sempre entra como nó de texto (textContent), então dado vindo da API nunca vira HTML.
export function el(tag, atributos = {}, ...filhos) {
  const elemento = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos ?? {})) {
    if (valor === false || valor === null || valor === undefined) continue;
    if (nome === 'class') elemento.className = valor;
    else if (nome.startsWith('on') && typeof valor === 'function') elemento.addEventListener(nome.slice(2).toLowerCase(), valor);
    else if (valor === true) elemento.setAttribute(nome, '');
    else elemento.setAttribute(nome, String(valor));
  }
  anexar(elemento, filhos);
  return elemento;
}

// Acrescenta filhos (nós, textos, números, arrays); ignora null/false/undefined.
export function anexar(pai, filhos) {
  for (const filho of filhos.flat(Infinity)) {
    if (filho === null || filho === undefined || filho === false) continue;
    pai.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
  return pai;
}

// Troca todo o conteúdo de um elemento.
export function trocar(pai, ...filhos) {
  pai.replaceChildren();
  return anexar(pai, filhos);
}

export const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
