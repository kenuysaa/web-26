# Revista Digital Acadêmico-Cultural · UFAM/ICET

Uma plataforma web para divulgar e arquivar pesquisas, projetos acadêmicos e eventos culturais produzidos pela comunidade do ICET. O sistema funciona como uma revista digital acadêmica.

## Perfis de Usuarios

|Perfil|O que pode fazer|
|------|----------------|
|Visitante|Navegar, buscar, filtrar e ler publicações|
|Usuario Institucional|Tudo do visitante + publicar artigos, denunciar conteúdo e solicitar papel de administrador. Login via e-mail institucional|
|Administrador|Tudo do usuário + julgar denúncias, suspender artigos e avaliar solicitações de admin|

# Stack
|Camada|Tecnologia|
|------|----------|
|Front-End|HTML, CSS e JavaScript (com React)|
|Back-End|Node.js + Express|
|Banco de Dados|PostgreSQL|

# Escopo
1. Publicação de artigos com mídias — cadastro de publicações com título, descrição, conteúdo, imagem e categoria; autoria derivada do usuário autenticado
2. Leitura de publicações — listagem em cards (imagem, título, descrição, autor, categoria, data) e leitura completa com interface limpa e responsiva
3. Busca, categorias e filtros — pesquisa textual por título, filtragem por categoria e ordenação cronológica, com paginação

# Como rodar (MVP)

## Pré-requisitos
- Node.js 24
- PostgreSQL 13 ou mais novo

## 1. Banco de dados (uma vez)
```bash
sudo apt install -y postgresql
sudo -u postgres psql -c "CREATE USER revista WITH PASSWORD 'revista' CREATEDB;"
sudo -u postgres createdb -O revista revista
sudo -u postgres createdb -O revista revista_test   # usado pelos testes
```

## 2. Backend (Express — porta 3000)
```bash
cd backend
cp .env.example .env
npm install
npm run db:setup   # recria as tabelas e carrega os dados de demonstração (apaga os dados atuais!)
npm run dev
```
Para os testes automatizados, crie `backend/.env.test` (mesmo formato, apontando para `revista_test`, com `UPLOAD_DIR=tests/.uploads`) e rode `npm test`.

## 3. Frontend (React + Vite — porta 5173)
```bash
cd frontend
npm install
npm run dev
```
Acesse **http://localhost:5173**. O Vite encaminha `/api` e `/uploads` para o backend.

## Contas de demonstração
| Perfil | E-mail | Senha |
|--------|--------|-------|
| Administrador | admin@icet.ufam.edu.br | admin12345 |
| Usuário Institucional | maria@icet.ufam.edu.br | senha12345 |
| Usuário Institucional | joao@icet.ufam.edu.br | senha12345 |

O login é **simulado**: aceita qualquer e-mail `@ufam.edu.br` (inclusive subdomínios como `@icet.ufam.edu.br`) com senha de no mínimo 8 caracteres, sem confirmação por e-mail. As senhas são guardadas com bcrypt e a sessão é um JWT em cookie `httpOnly` (8 h).

# Estrutura

Segue o diagrama de componentes ([docs/diagramas/componentes-diagrama.drawio.pdf](docs/diagramas/componentes-diagrama.drawio.pdf)):

| Componente | Pasta |
|------------|-------|
| UI | `frontend/src/pages/`, `frontend/src/components/` |
| Store (estados e eventos) | `frontend/src/store/AuthContext.jsx` |
| ApiClient (HTTP/JSON) | `frontend/src/api/client.js` |
| Middlewares | `backend/src/middlewares/` (sessão JWT, upload, erros) |
| Controllers | `backend/src/routes/`, `backend/src/controllers/` |
| Services | `backend/src/services/` (regras de negócio e validação) |
| Repositories | `backend/src/repositories/` (SQL com `pg`) |
| PostgreSQL | `backend/src/db/schema.sql` (fiel ao diagrama ER) |

## API
| Método | Rota | Acesso |
|--------|------|--------|
| POST | `/api/auth/cadastro` | público |
| POST | `/api/auth/login` | público |
| GET | `/api/auth/me` | logado |
| POST | `/api/auth/logout` | público |
| GET | `/api/categorias` | público |
| GET | `/api/artigos?busca=&categoria=&ordem=recentes\|antigos&pagina=` | público (9 por página) |
| GET | `/api/artigos/:id` | público |
| POST | `/api/artigos` (multipart: titulo, descricao, conteudo, categoria_id, imagem) | logado |

## Fora do MVP
Denúncias, exclusão de artigos pelo administrador e solicitação de papel de administrador estão no diagrama de Caso de Uso ([docs/diagramas/caso-de-uso.drawio.pdf](docs/diagramas/caso-de-uso.drawio.pdf)) e as tabelas já existem no banco, mas ainda não têm telas nem rotas.

# Diagramas

Todos em [docs/diagramas/](docs/diagramas/), cada um como `.drawio` (editável) e `.drawio.pdf`:

| Diagrama | Arquivo |
|----------|---------|
| Caso de Uso | `caso-de-uso` |
| Entidade-Relacionamento (banco) | `er-diagrama` |
| Componentes | `componentes-diagrama` |
| Classes — domínio | `classe-dominio` |
| Classes — implementação (módulos do código) | `classe-implementacao` |
| Sequência — cadastro, login e sessão | `sequencia-cadastro-login` |
| Sequência — publicar artigo | `sequencia-publicar-artigo` |
| Sequência — listar, buscar e filtrar | `sequencia-listar-buscar` |
| Implantação (arquitetura de execução) | `arquitetura-implantacao` |
| Atividade — publicar artigo | `atividade-publicar` |

Os diagramas UML (exceto ER e Componentes) são gerados por scripts em [docs/diagramas/gerador/](docs/diagramas/gerador/):
`bash docs/diagramas/gerador/exportar.sh` regenera os `.drawio`/PDFs (requer draw.io instalado) e
`python3 docs/diagramas/gerador/verificar.py` confere se os nomes citados nos diagramas existem no código.
