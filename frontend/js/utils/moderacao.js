// Texto da faixa de artigo arquivado, conforme quem está vendo.
export function avisoArquivado({ ehAutor }) {
  return ehAutor
    ? 'Esta publicação foi arquivada pela moderação e saiu do ar. Só você consegue vê-la.'
    : 'Publicação arquivada: ela saiu do ar para os leitores. O autor continua vendo o conteúdo no perfil dele.';
}
