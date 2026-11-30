// Só permite voltar para uma página deste site (evita redirecionamento para outro site).
// O caminho é interpretado como o navegador faria (o parser de URL descarta tabs e quebras
// de linha), e só é aceito se continuar na mesma origem.
const BASE = 'http://ada.local';

export function destinoSeguro(voltar) {
  if (typeof voltar !== 'string' || !voltar.startsWith('/')) return '/';
  let url;
  try {
    url = new URL(voltar, BASE);
  } catch {
    return '/';
  }
  if (url.origin !== BASE) return '/';
  return url.pathname + url.search + url.hash;
}
