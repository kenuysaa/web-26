-- Esquema da ADA — Revista Digital Acadêmico-Cultural UFAM/ICET.
-- Base: diagrama ER (docs/diagramas/er-diagrama.drawio), estendido para o CRUD completo
-- (ver docs/diagramas/mudancas-der.md). ATENÇÃO: recria todas as tabelas (apaga os dados).

DROP TABLE IF EXISTS solicitacoes_admin, denuncias, artigos, categorias, usuarios, diretorio_ufam CASCADE;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Diretório institucional SIMULADO: faz o papel do sistema da UFAM no cadastro (RF01).
CREATE TABLE diretorio_ufam (
  email        VARCHAR(150) PRIMARY KEY
    CHECK (email ~* '@([a-z0-9-]+\.)*ufam\.edu\.br$'),
  nome         VARCHAR(150) NOT NULL,
  vinculo      VARCHAR(20)  NOT NULL CHECK (vinculo IN ('discente', 'docente', 'tecnico')),
  curso_setor  VARCHAR(120) NOT NULL
);

CREATE TABLE usuarios (
  id                     SERIAL PRIMARY KEY,
  nome                   VARCHAR(150) NOT NULL,                                -- copiado do diretório
  email_institucional    VARCHAR(150) NOT NULL
    CHECK (email_institucional ~* '@([a-z0-9-]+\.)*ufam\.edu\.br$')            -- RF01
    REFERENCES diretorio_ufam(email),
  senha_hash             VARCHAR(255) NOT NULL,                                -- bcrypt (RN05)
  papel                  VARCHAR(10)  NOT NULL DEFAULT 'usuario'
    CHECK (papel IN ('usuario', 'admin')),
  vinculo                VARCHAR(20)  NOT NULL CHECK (vinculo IN ('discente', 'docente', 'tecnico')),
  curso                  VARCHAR(120) NOT NULL,                                -- editável no perfil
  foto_url               VARCHAR(255) NULL,
  criado_em              TIMESTAMPTZ  NOT NULL DEFAULT now(),
  excluido_em            TIMESTAMPTZ NULL,
  excluido_por_admin_id  INT NULL REFERENCES usuarios(id),
  CHECK (excluido_por_admin_id IS NULL OR excluido_em IS NOT NULL),
  CHECK (excluido_por_admin_id <> id)
);
CREATE UNIQUE INDEX usuarios_email_ativo_uk
  ON usuarios (lower(email_institucional)) WHERE excluido_em IS NULL;

CREATE TABLE categorias (
  id                     SERIAL PRIMARY KEY,
  nome                   VARCHAR(60) NOT NULL,
  excluido_em            TIMESTAMPTZ NULL,
  excluido_por_admin_id  INT NULL REFERENCES usuarios(id),
  CHECK (excluido_por_admin_id IS NULL OR excluido_em IS NOT NULL)
);
CREATE UNIQUE INDEX categorias_nome_ativo_uk ON categorias (nome) WHERE excluido_em IS NULL;

CREATE TABLE artigos (
  id                     SERIAL PRIMARY KEY,                                   -- RN03
  titulo                 VARCHAR(200) NOT NULL,
  descricao              VARCHAR(500) NOT NULL,
  conteudo               TEXT NOT NULL,
  imagem_url             VARCHAR(255) NOT NULL,
  subtipo                VARCHAR(40) NULL,                                     -- PIBIC, PIBIT, PACE…
  publicado_em           TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em          TIMESTAMPTZ NULL,
  autor_id               INT NOT NULL REFERENCES usuarios(id),                 -- RF02
  categoria_id           INT NOT NULL REFERENCES categorias(id),
  arquivado_em           TIMESTAMPTZ NULL,                                     -- moderação (definitivo)
  arquivado_por          INT NULL REFERENCES usuarios(id),
  excluido_em            TIMESTAMPTZ NULL,                                     -- exclusão pelo autor
  excluido_por_admin_id  INT NULL REFERENCES usuarios(id),                     -- mantido do ER (não usado)
  CHECK ((arquivado_em IS NULL) = (arquivado_por IS NULL)),
  CHECK (excluido_por_admin_id IS NULL OR excluido_em IS NOT NULL)
);
CREATE INDEX artigos_titulo_trgm_idx ON artigos USING gin (titulo gin_trgm_ops);  -- RF07
CREATE INDEX artigos_categoria_idx ON artigos (categoria_id);                      -- RF08
CREATE INDEX artigos_publicado_em_idx ON artigos (publicado_em);
CREATE INDEX artigos_autor_idx ON artigos (autor_id);

CREATE TABLE denuncias (
  id                     SERIAL PRIMARY KEY,
  tipo                   VARCHAR(20) NOT NULL CHECK (tipo IN ('plagio', 'ofensivo', 'falso', 'outro')),
  motivo                 VARCHAR(500) NOT NULL,                                -- detalhes
  situacao               VARCHAR(20) NOT NULL DEFAULT 'pendente'
    CHECK (situacao IN ('pendente', 'em_analise', 'procedente', 'improcedente')),
  criado_em              TIMESTAMPTZ NOT NULL DEFAULT now(),
  artigo_id              INT NOT NULL REFERENCES artigos(id),
  denunciante_id         INT NOT NULL REFERENCES usuarios(id),                 -- RF04
  avaliado_por           INT NULL REFERENCES usuarios(id),
  avaliado_em            TIMESTAMPTZ NULL,
  excluido_em            TIMESTAMPTZ NULL,
  excluido_por_admin_id  INT NULL REFERENCES usuarios(id),
  CHECK (excluido_por_admin_id IS NULL OR excluido_em IS NOT NULL)
);
CREATE UNIQUE INDEX denuncias_artigo_denunciante_uk
  ON denuncias (artigo_id, denunciante_id) WHERE excluido_em IS NULL;

CREATE TABLE solicitacoes_admin (                                              -- RF10
  id                     SERIAL PRIMARY KEY,
  usuario_id             INT NOT NULL REFERENCES usuarios(id),
  motivo                 VARCHAR(500) NOT NULL,
  situacao               VARCHAR(20) NOT NULL DEFAULT 'pendente'
    CHECK (situacao IN ('pendente', 'aprovada', 'recusada', 'cancelada')),
  justificativa          VARCHAR(500) NULL,                                    -- motivo da recusa
  avaliado_por           INT NULL REFERENCES usuarios(id),
  criado_em              TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (avaliado_por IS NULL OR avaliado_por <> usuario_id)
);
CREATE UNIQUE INDEX solicitacoes_admin_pendente_uk
  ON solicitacoes_admin (usuario_id) WHERE situacao = 'pendente';

-- Categorias reconhecidas pelo sistema (RNF07)
INSERT INTO categorias (nome) VALUES
  ('Curso'), ('Pesquisa Científica'), ('Eventos Científicos'), ('Eventos Culturais');

-- Diretório simulado (pessoas fictícias). Quem não tem conta no seed pode se cadastrar na demonstração.
INSERT INTO diretorio_ufam (email, nome, vinculo, curso_setor) VALUES
  ('admin@ufam.edu.br',           'Admin ADA',              'tecnico',  'Coordenação Acadêmica do ICET'),
  ('maria.souza@ufam.edu.br',     'Maria Souza',            'discente', 'Engenharia de Software'),
  ('joao.lima@ufam.edu.br',       'João Lima',              'discente', 'Licenciatura em Química'),
  ('ana.lima@ufam.edu.br',        'Ana Beatriz Lima',       'discente', 'Engenharia de Software'),
  ('rafael.tavares@ufam.edu.br',  'Rafael Tavares',         'discente', 'Engenharia de Software'),
  ('larissa.moraes@ufam.edu.br',  'Larissa Moraes',         'discente', 'Engenharia de Software'),
  ('davi.castro@ufam.edu.br',     'Davi Castro',            'discente', 'Engenharia de Software'),
  ('clara.vieira@ufam.edu.br',    'Clara Letícia Vieira',   'discente', 'Sistemas de Informação'),
  ('paulo.rocha@ufam.edu.br',     'Paulo Rocha',            'docente',  'Engenharia de Software'),
  ('helena.costa@ufam.edu.br',    'Helena Costa',           'docente',  'Licenciatura em Química'),
  ('marcos.silva@ufam.edu.br',    'Marcos Silva',           'tecnico',  'Biblioteca Setorial do ICET'),
  ('beatriz.nunes@ufam.edu.br',   'Beatriz Nunes',          'discente', 'Agronomia'),
  ('autor@ufam.edu.br',           'Autora Teste',           'discente', 'Engenharia de Software'),
  ('outro@ufam.edu.br',           'Outro Teste',            'discente', 'Sistemas de Informação'),
  ('terceiro@ufam.edu.br',        'Terceiro Teste',         'docente',  'Licenciatura em Química');
