import bcrypt from 'bcryptjs';

// Imagem de capa por categoria (arquivos em seed-assets/).
export const IMAGENS_SEED = {
  'Curso': 'curso.svg',
  'Pesquisa Científica': 'pesquisa.svg',
  'Eventos Científicos': 'eventos-cientificos.svg',
  'Eventos Culturais': 'eventos-culturais.svg',
};

// Contas já criadas (os e-mails existem no diretório simulado do schema.sql).
const USUARIOS = [
  { chave: 'admin', email: 'admin@ufam.edu.br', senha: 'admin12345', papel: 'admin' },
  { chave: 'maria', email: 'maria.souza@ufam.edu.br', senha: 'senha12345', papel: 'usuario' },
  { chave: 'joao', email: 'joao.lima@ufam.edu.br', senha: 'senha12345', papel: 'usuario' },
];

// Subtipos de alguns artigos de pesquisa (índice em ARTIGOS → subtipo).
const SUBTIPOS = { 3: 'PIBIC', 4: 'PIBIT', 5: 'PACE' };

// [categoria, autor, título, descrição, dias atrás]
const ARTIGOS = [
  ['Curso', 'maria', 'Engenharia de Software no ICET: o que esperar do curso', 'Um panorama da grade, dos laboratórios e das oportunidades de estágio para quem está chegando.', 2],
  ['Curso', 'joao', 'Licenciatura em Química forma nova turma em Itacoatiara', 'Formandos apresentaram trabalhos de conclusão voltados ao ensino de ciências na rede pública.', 15],
  ['Curso', 'maria', 'Sistemas de Informação abre monitoria de Algoritmos', 'Estudantes do segundo período em diante podem se candidatar até o fim do mês.', 33],
  ['Pesquisa Científica', 'joao', 'PIBIC estuda a qualidade da água do Rio Amazonas', 'Projeto coleta amostras em pontos próximos a Itacoatiara e analisa parâmetros físico-químicos.', 4],
  ['Pesquisa Científica', 'maria', 'PIBIT desenvolve sensor de baixo custo para piscicultura', 'Protótipo mede oxigênio dissolvido e envia alertas pelo celular dos produtores.', 20],
  ['Pesquisa Científica', 'joao', 'PACE leva oficinas de programação a escolas do município', 'Projeto de extensão atende alunos do ensino médio com aulas práticas aos sábados.', 41],
  ['Eventos Científicos', 'maria', 'Semana de Ciência e Tecnologia do ICET divulga programação', 'Palestras, minicursos e mostra de projetos acontecem no auditório central.', 1],
  ['Eventos Científicos', 'joao', 'Estudantes apresentam trabalhos no Congresso Amazônico de Computação', 'Três artigos do instituto foram aceitos na trilha principal do evento.', 26],
  ['Eventos Científicos', 'maria', 'Workshop de Química Verde reúne pesquisadores da região', 'Encontro discutiu métodos sustentáveis de síntese e tratamento de resíduos.', 48],
  ['Eventos Culturais', 'joao', 'Sarau do ICET celebra a cultura do interior amazonense', 'Música, poesia e dança tomaram o pátio do instituto na última sexta-feira.', 7],
  ['Eventos Culturais', 'maria', 'Exposição fotográfica retrata o cotidiano às margens do rio', 'Fotografias de estudantes ficam expostas na biblioteca até o fim do semestre.', 29],
  ['Eventos Culturais', 'joao', 'Festival de Cinema Universitário recebe inscrições', 'Curtas produzidos por estudantes da UFAM concorrem em três categorias.', 55],
];

function conteudoDe(titulo) {
  return `${titulo} é uma das iniciativas que mostram a força da comunidade acadêmica do ICET. ` +
    'Professores, técnicos e estudantes trabalham juntos para levar o conhecimento produzido no instituto ' +
    'para além da sala de aula.\n\n## Como participar\n\n' +
    'Quem quiser se envolver pode procurar a coordenação do curso ou os organizadores da iniciativa.\n\n' +
    '> Este texto é um **conteúdo de demonstração** criado para a apresentação da ADA.';
}

export async function seed(pool) {
  const ids = {};
  for (const u of USUARIOS) {
    const hash = await bcrypt.hash(u.senha, 10);
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nome, email_institucional, senha_hash, papel, vinculo, curso)
       SELECT nome, email, $2, $3, vinculo, curso_setor FROM diretorio_ufam WHERE email = $1
       RETURNING id`,
      [u.email, hash, u.papel],
    );
    ids[u.chave] = rows[0].id;
  }
  const { rows: cats } = await pool.query('SELECT id, nome FROM categorias');
  const catId = Object.fromEntries(cats.map((c) => [c.nome, c.id]));

  const artigoIds = [];
  for (const [i, [categoria, autor, titulo, descricao, dias]] of ARTIGOS.entries()) {
    const { rows } = await pool.query(
      `INSERT INTO artigos (titulo, descricao, conteudo, imagem_url, subtipo, publicado_em, autor_id, categoria_id)
       VALUES ($1,$2,$3,$4,$5, now() - make_interval(days => $6), $7, $8) RETURNING id`,
      [titulo, descricao, conteudoDe(titulo), `/uploads/seed/${IMAGENS_SEED[categoria]}`, SUBTIPOS[i] ?? null,
        dias, ids[autor], catId[categoria]],
    );
    artigoIds.push(rows[0].id);
  }

  // Fila do painel admin para a demonstração: 2 denúncias de João contra artigos de Maria e 1 solicitação.
  await pool.query(
    `INSERT INTO denuncias (tipo, motivo, artigo_id, denunciante_id) VALUES
     ('plagio', 'Trechos iguais a uma reportagem publicada em outro site.', $1, $3),
     ('falso', 'As datas do evento não conferem com o calendário oficial.', $2, $3)`,
    [artigoIds[4], artigoIds[6], ids.joao],
  );
  await pool.query(
    `INSERT INTO solicitacoes_admin (usuario_id, motivo) VALUES ($1, $2)`,
    [ids.maria, 'Participo do centro acadêmico e quero ajudar a manter as publicações confiáveis.'],
  );
}