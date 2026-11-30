import { el, trocar } from '../dom.js';

export function montarRodape() {
  const alvo = document.getElementById('rodape');
  if (!alvo) return;
  alvo.className = 'rodape';
  trocar(alvo, el('div', { class: 'container rodape-interno' },
    el('div', { class: 'rodape-marca' },
      el('strong', {}, 'ADA'),
      el('p', {}, 'Plataforma para divulgar e arquivar pesquisas, projetos e eventos da comunidade do Instituto de Ciências Exatas e Tecnologia da UFAM, em Itacoatiara.')),
    el('span', { class: 'rodape-assinatura' }, 'Projeto final de Desenvolvimento Web')));
}
