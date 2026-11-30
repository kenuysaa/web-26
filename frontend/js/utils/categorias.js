// Cores por categoria (protótipo ADA): chip = destaque, fundo = cor por trás da imagem.
export const CATEGORIAS_COR = {
  'Curso': { chip: '#3D6FA8', fundo: '#1D3A5F' },
  'Pesquisa Científica': { chip: '#3F7A4F', fundo: '#2F4A3A' },
  'Eventos Científicos': { chip: '#6B4BA8', fundo: '#3B2A63' },
  'Eventos Culturais': { chip: '#A0651A', fundo: '#6A3F1E' },
};

export function corDa(nome) {
  return CATEGORIAS_COR[nome] ?? { chip: '#5B5F68', fundo: '#13294B' };
}

export const VINCULOS = { discente: 'Discente', docente: 'Docente', tecnico: 'Técnico(a) administrativo(a)' };

export const TIPOS_DENUNCIA = [
  { id: 'plagio', titulo: 'Plágio', desc: 'O texto ou as imagens copiam trabalho de outra pessoa sem crédito.' },
  { id: 'ofensivo', titulo: 'Conteúdo ofensivo', desc: 'Discurso de ódio, assédio ou ataques pessoais.' },
  { id: 'falso', titulo: 'Informação falsa', desc: 'Dados, datas ou fatos que não conferem com a realidade.' },
  { id: 'outro', titulo: 'Outro problema', desc: 'Algo que viola as diretrizes da UFAM e não está acima.' },
];

export function iniciais(nome = '') {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes.at(-1)[0] : '')).toUpperCase();
}
