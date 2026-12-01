// Botões "Voltar" (<a class="voltar">): voltam no histórico quando a página anterior é deste site.
import { icone } from './icones.js';

export function ligarBotoesVoltar() {
  for (const a of document.querySelectorAll('a.voltar')) {
    a.replaceChildren(icone('voltar'), 'Voltar');
    a.addEventListener('click', (e) => {
      if (document.referrer.startsWith(location.origin) && history.length > 1) {
        e.preventDefault();
        history.back();
      }
    });
  }
}
